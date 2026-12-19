package com.trendzy.business.contact;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * A brand's partnership enquiry from /partners. Kept so no lead is lost when mail fails; the privacy page says
 * enquiries are kept for 12 months and deleted on request. No visitor IP or device data is stored.
 */
@Entity
@Table(name = "partner_enquiries")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PartnerEnquiry {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(nullable = false, length = 100)
    private String brandName;

    @Column(nullable = false, length = 200)
    private String website;

    @Column(nullable = false, length = 30)
    private String instagram;

    @Column(nullable = false, length = 100)
    private String contactName;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(nullable = false, length = 40)
    private String interest;

    @Column(length = 40)
    private String budget;

    @Column(length = 3000)
    private String message;

    /** Whether the notification mail to the team was accepted by the mail server. */
    private boolean mailed;

    @Builder.Default
    private Instant createdAt = Instant.now();
}
