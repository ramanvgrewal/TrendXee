package com.trendzy.business.contact;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PartnerEnquiryControllerTest {
    private final JavaMailSender sender = mock(JavaMailSender.class);
    private final PartnerEnquiryRepository repository = mock(PartnerEnquiryRepository.class);
    private final ObjectMapper json = new ObjectMapper();
    private MockMvc mvc;

    @BeforeEach void setup() {
        mvc = MockMvcBuilders.standaloneSetup(new PartnerEnquiryController(sender, repository, "hello@trendxee.com", "hello@trendxee.com")).build();
        when(repository.save(any(PartnerEnquiry.class))).thenAnswer(call -> call.getArgument(0));
    }

    private Map<String, Object> enquiry() {
        Map<String, Object> body = new HashMap<>();
        body.put("brandName", " Odd Grab ");
        body.put("website", "oddgrab.in");
        body.put("instagram", "https://www.instagram.com/OddGrab/");
        body.put("contactName", "Asha Rao");
        body.put("email", "asha@oddgrab.in");
        body.put("interest", "sponsored_edit");
        body.put("budget", "10k_25k");
        body.put("message", "We launch a winter drop on 5 January.\nCan we talk?");
        return body;
    }

    private org.springframework.test.web.servlet.ResultActions send(Map<String, Object> body) throws Exception {
        return mvc.perform(post("/api/contact/partners").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)));
    }

    @Test void anEnquiryIsMailedToTheTeamAndStored() throws Exception {
        send(enquiry()).andExpect(status().isOk());
        var mail = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(mail.capture());
        assertArrayEquals(new String[]{"hello@trendxee.com"}, mail.getValue().getTo());
        assertEquals("asha@oddgrab.in", mail.getValue().getReplyTo());
        assertEquals("Partnership enquiry: Odd Grab", mail.getValue().getSubject());
        assertTrue(mail.getValue().getText().contains("Instagram: @oddgrab"));
        assertTrue(mail.getValue().getText().contains("Sponsored edit page"));
        assertTrue(mail.getValue().getText().contains("₹10,000–25,000"));
        var saved = ArgumentCaptor.forClass(PartnerEnquiry.class);
        verify(repository).save(saved.capture());
        assertEquals("https://oddgrab.in", saved.getValue().getWebsite());
        assertEquals("oddgrab", saved.getValue().getInstagram());
        assertTrue(saved.getValue().isMailed());
    }

    @Test void budgetAndMessageAreOptional() throws Exception {
        Map<String, Object> body = enquiry();
        body.remove("budget");
        body.put("message", "");
        send(body).andExpect(status().isOk());
        var saved = ArgumentCaptor.forClass(PartnerEnquiry.class);
        verify(repository).save(saved.capture());
        assertNull(saved.getValue().getBudget());
        assertNull(saved.getValue().getMessage());
    }

    @Test void invalidFieldsAreNamedAndNothingIsSentOrStored() throws Exception {
        Map<String, Object> body = enquiry();
        body.put("website", "not a site");
        body.put("instagram", "@bad handle!");
        body.put("email", "a@example.com\r\nBcc: b@example.com");
        body.put("interest", "free_listing_boost");
        body.put("budget", "₹1 crore");
        body.put("brandName", "Brand\u0007");
        send(body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.length()").value(6));
        verifyNoInteractions(sender, repository);
    }

    @Test void filledHoneypotIsAcceptedSilently() throws Exception {
        Map<String, Object> body = enquiry();
        body.put("officeFax", "123");
        send(body).andExpect(status().isOk());
        verifyNoInteractions(sender, repository);
    }

    @Test void aMailOutageStillKeepsTheLead() throws Exception {
        doThrow(new MailSendException("smtp down")).when(sender).send(any(SimpleMailMessage.class));
        send(enquiry()).andExpect(status().isOk());
        var saved = ArgumentCaptor.forClass(PartnerEnquiry.class);
        verify(repository).save(saved.capture());
        assertFalse(saved.getValue().isMailed());
    }

    @Test void failingBothMailAndStorageIsReportedWithoutDetails() throws Exception {
        doThrow(new MailSendException("smtp secret")).when(sender).send(any(SimpleMailMessage.class));
        when(repository.save(any(PartnerEnquiry.class))).thenThrow(new RuntimeException("db secret"));
        var response = send(enquiry()).andExpect(status().isServiceUnavailable()).andReturn().getResponse();
        assertFalse(response.getContentAsString().contains("secret"));
    }

    @Test void repeatedEnquiriesAreRateLimited() throws Exception {
        for (int i = 0; i < 5; i++) send(enquiry()).andExpect(status().isOk());
        send(enquiry()).andExpect(status().isTooManyRequests());
        verify(sender, times(5)).send(any(SimpleMailMessage.class));
    }

    @Test void lineBreaksInOneLineFieldsCannotReachTheMailHeaders() {
        assertEquals("Brand Bcc: x@example.com", PartnerEnquiryController.line("Brand\r\nBcc: x@example.com", 2, 100));
    }

    @Test void handlesAndWebsitesAreNormalised() {
        assertEquals("brand.in", PartnerEnquiryController.instagram("@Brand.In"));
        assertEquals("brand_x", PartnerEnquiryController.instagram("instagram.com/brand_x?igsh=abc"));
        assertNull(PartnerEnquiryController.instagram("https://evil.example/brand"));
        assertEquals("https://www.brand.in/shop", PartnerEnquiryController.website("https://www.brand.in/shop"));
        assertNull(PartnerEnquiryController.website("https://user@brand.in"));
        assertNull(PartnerEnquiryController.website("localhost"));
    }
}
