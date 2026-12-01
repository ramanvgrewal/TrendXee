package com.trendzy.api.controller;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class BrandDirectoryTest {

    @Test void aLabelGoesByItsMostUsedSpelling() {
        assertEquals("Off Duty", EditController.commonName(List.of("Offduty", "Off Duty", "Off Duty"), null));
        // A tie goes to the best card, which comes first.
        assertEquals("Everdion", EditController.commonName(List.of("Everdion", "everdionofficial"), null));
        assertNull(EditController.commonName(List.of(), null));
    }

    @Test void aRealNameBeatsTheInstagramHandle() {
        assertEquals("Urban Monkey", EditController.commonName(List.of("urbanmonkeyindia", "urbanmonkeyindia", "Urban Monkey"), "urbanmonkey.india"));
        // When the handle is the only name there is, it stays.
        assertEquals("comet", EditController.commonName(List.of("comet"), "comet"));
    }

    @Test void theHandleNamesALabelElseItsName() {
        assertEquals("offduty.india", EditController.labelKey("OffDuty.India", "Off Duty"));
        assertEquals("off duty", EditController.labelKey(null, "Off Duty"));
        assertEquals("off duty", EditController.labelKey("  ", "Off Duty "));
    }
}
