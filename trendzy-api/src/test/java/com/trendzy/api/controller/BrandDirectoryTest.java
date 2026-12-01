package com.trendzy.api.controller;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class BrandDirectoryTest {

    @Test void aLabelGoesByItsMostUsedSpelling() {
        assertEquals("Off Duty", EditController.commonName(List.of("Offduty", "Off Duty", "Off Duty")));
        // A tie goes to the best card, which comes first.
        assertEquals("Everdion", EditController.commonName(List.of("Everdion", "everdionofficial")));
        assertNull(EditController.commonName(List.of()));
    }

    @Test void theHandleNamesALabelElseItsName() {
        assertEquals("offduty.india", EditController.labelKey("OffDuty.India", "Off Duty"));
        assertEquals("off duty", EditController.labelKey(null, "Off Duty"));
        assertEquals("off duty", EditController.labelKey("  ", "Off Duty "));
    }
}
