package com.trendzy.business.contact;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Brand partnership enquiries from /partners. Each enquiry is mailed to the team (the brand's address as
 * reply-to) and stored, so a mail outage never loses a lead. Same protections as /api/contact: a hidden
 * honeypot field, a per-visitor limit, server-side validation, and no visitor data in logs or responses.
 */
@Slf4j
@RestController
@RequestMapping("/api/contact/partners")
public class PartnerEnquiryController {
    /** What the brand is interested in; labels as the form shows them. */
    static final Map<String, String> INTERESTS = Map.of(
            "featured_reel", "Featured reel on Instagram",
            "sponsored_edit", "Sponsored edit page",
            "brand_spotlight", "Brand page spotlight",
            "affiliate", "Affiliate or discount-code partnership",
            "other", "Something else");
    /** Optional budget bands, never exact amounts. */
    static final Map<String, String> BUDGETS = Map.of(
            "under_10k", "Under ₹10,000",
            "10k_25k", "₹10,000–25,000",
            "25k_50k", "₹25,000–50,000",
            "50k_plus", "Above ₹50,000",
            "not_sure", "Not sure yet");
    private static final Pattern HANDLE = Pattern.compile("[A-Za-z0-9._]{1,30}");
    private static final Pattern INSTAGRAM_URL =
            Pattern.compile("(?i)^(?:https?://)?(?:www\\.)?instagram\\.com/([A-Za-z0-9._]{1,30})/?(?:[?#].*)?$");

    private final JavaMailSender mailSender;
    private final PartnerEnquiryRepository repository;
    private final String from;
    private final String to;
    private final ContactRateLimit rateLimit = new ContactRateLimit();

    public PartnerEnquiryController(JavaMailSender mailSender, PartnerEnquiryRepository repository,
                                    @Value("${app.contact.from:${spring.mail.username:hello@trendxee.com}}") String from,
                                    @Value("${app.contact.to:hello@trendxee.com}") String to) {
        this.mailSender = mailSender;
        this.repository = repository;
        this.from = from == null || from.isBlank() ? "hello@trendxee.com" : from;
        this.to = to == null || to.isBlank() ? "hello@trendxee.com" : to;
    }

    /** officeFax is the honeypot: people never see it, form-filling bots do. */
    public record PartnerRequest(String brandName, String website, String instagram, String contactName, String email,
                                 String interest, String budget, String message, String officeFax) {}

    @PostMapping
    public ResponseEntity<?> submit(@RequestBody(required = false) PartnerRequest payload, HttpServletRequest request) {
        if (payload == null) return invalid(List.of("brandName"));
        if (payload.officeFax() != null && !payload.officeFax().isBlank()) {
            return ResponseEntity.ok(Map.of("success", true));
        }
        List<String> fields = new ArrayList<>();
        String brand = line(payload.brandName(), 2, 100);
        if (brand == null) fields.add("brandName");
        String website = website(payload.website());
        if (website == null) fields.add("website");
        String instagram = instagram(payload.instagram());
        if (instagram == null) fields.add("instagram");
        String contact = line(payload.contactName(), 2, 100);
        if (contact == null) fields.add("contactName");
        String email = payload.email() == null ? "" : payload.email().strip();
        if (!ContactController.validEmail(email)) fields.add("email");
        String interest = payload.interest() == null ? "" : payload.interest().strip();
        if (!INTERESTS.containsKey(interest)) fields.add("interest");
        String budget = payload.budget() == null ? "" : payload.budget().strip();
        if (!budget.isEmpty() && !BUDGETS.containsKey(budget)) fields.add("budget");
        String message = message(payload.message());
        if (message == null) fields.add("message");
        if (!fields.isEmpty()) return invalid(fields);

        if (!rateLimit.allow(request.getRemoteAddr())) {
            return ResponseEntity.status(429).header("Retry-After", "900")
                    .body(Map.of("error", "Too many enquiries. Please wait 15 minutes before trying again."));
        }

        PartnerEnquiry enquiry = PartnerEnquiry.builder()
                .brandName(brand).website(website).instagram(instagram).contactName(contact).email(email)
                .interest(interest).budget(budget.isEmpty() ? null : budget).message(message.isEmpty() ? null : message)
                .build();
        boolean mailed = false;
        try {
            mailSender.send(mail(enquiry));
            mailed = true;
        } catch (Exception error) {
            log.warn("Partner enquiry mail failed: {}", error.getClass().getSimpleName());
        }
        enquiry.setMailed(mailed);
        boolean stored = false;
        try {
            repository.save(enquiry);
            stored = true;
        } catch (Exception error) {
            log.warn("Partner enquiry not stored: {}", error.getClass().getSimpleName());
        }
        if (!mailed && !stored) {
            return ResponseEntity.status(503).body(Map.of("error", "Your enquiry was not sent. Please try again later."));
        }
        return ResponseEntity.ok(Map.of("success", true));
    }

    private SimpleMailMessage mail(PartnerEnquiry e) {
        SimpleMailMessage mail = new SimpleMailMessage();
        mail.setFrom(from);
        mail.setTo(to);
        mail.setReplyTo(e.getEmail());
        mail.setSubject("Partnership enquiry: " + e.getBrandName());
        mail.setText("""
                Partnership enquiry from trendxee.com/partners

                Brand: %s
                Website: %s
                Instagram: @%s (https://www.instagram.com/%s/)
                Contact: %s <%s>
                Interested in: %s
                Budget: %s

                Message:
                %s

                Reply to this email to answer the brand.
                """.formatted(e.getBrandName(), e.getWebsite(), e.getInstagram(), e.getInstagram(), e.getContactName(),
                e.getEmail(), INTERESTS.get(e.getInterest()),
                e.getBudget() == null ? "Not given" : BUDGETS.get(e.getBudget()),
                e.getMessage() == null ? "(none)" : e.getMessage()));
        return mail;
    }

    private static ResponseEntity<Map<String, Object>> invalid(List<String> fields) {
        return ResponseEntity.badRequest().body(Map.of("error", "Please check the highlighted fields.", "fields", fields));
    }

    /** One line of text, trimmed, within the length range, with no control characters (no header injection). */
    static String line(String value, int min, int max) {
        if (value == null) return null;
        String text = value.strip().replaceAll("\\s+", " ");
        if (text.length() < min || text.length() > max || text.chars().anyMatch(Character::isISOControl)) return null;
        return text;
    }

    /** Optional free text up to 3,000 characters; line breaks allowed, other control characters not. */
    static String message(String value) {
        if (value == null) return "";
        String text = value.strip().replace("\r\n", "\n");
        if (text.length() > 3000) return null;
        for (char c : text.toCharArray()) if (Character.isISOControl(c) && c != '\n' && c != '\t') return null;
        return text;
    }

    /** The brand's site as an https:// (or http://) address; "brand.in" becomes "https://brand.in". */
    static String website(String value) {
        String text = line(value, 4, 200);
        if (text == null || text.contains(" ")) return null;
        if (!text.toLowerCase(Locale.ROOT).matches("^https?://.*")) text = "https://" + text;
        try {
            URI uri = URI.create(text);
            String host = uri.getHost();
            if (host == null || !host.contains(".") || uri.getUserInfo() != null || host.startsWith(".") || host.endsWith(".")) return null;
            return uri.toString();
        } catch (IllegalArgumentException error) {
            return null;
        }
    }

    /** The handle alone: "@brand", "brand" and "instagram.com/brand" all become "brand". */
    static String instagram(String value) {
        String text = line(value, 1, 120);
        if (text == null) return null;
        Matcher url = INSTAGRAM_URL.matcher(text);
        String handle = url.matches() ? url.group(1) : text.startsWith("@") ? text.substring(1) : text;
        return HANDLE.matcher(handle).matches() ? handle.toLowerCase(Locale.ROOT) : null;
    }
}
