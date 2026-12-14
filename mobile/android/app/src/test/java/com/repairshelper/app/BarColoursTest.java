package com.repairshelper.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** The colour parsing behind the status / navigation bar sync in MainActivity. */
public class BarColoursTest {

    private static final int FALLBACK = 0xFF123456;

    @Test
    public void parsesComputedStyleColours() {
        assertEquals(0xFFF8FAFC, MainActivity.parseColor("rgb(248, 250, 252)", FALLBACK));
        assertEquals(0xFF0B0C0E, MainActivity.parseColor("rgba(11, 12, 14, 1)", FALLBACK));
        assertEquals(0xFFFFFFFF, MainActivity.parseColor("RGB(255,255,255)", FALLBACK));
    }

    @Test
    public void seeThroughOrUnknownColoursFallBack() {
        assertEquals(FALLBACK, MainActivity.parseColor("rgba(0, 0, 0, 0)", FALLBACK));
        assertEquals(FALLBACK, MainActivity.parseColor("rgba(15, 23, 42, 0.4)", FALLBACK));
        assertEquals(FALLBACK, MainActivity.parseColor("transparent", FALLBACK));
        assertEquals(FALLBACK, MainActivity.parseColor("oklch(0.98 0 0)", FALLBACK));
        assertEquals(FALLBACK, MainActivity.parseColor(null, FALLBACK));
    }

    @Test
    public void picksIconColourByBrightness() {
        assertTrue(MainActivity.isLight(0xFFF8FAFC));
        assertTrue(MainActivity.isLight(0xFFFFFFFF));
        assertFalse(MainActivity.isLight(0xFF0B0C0E));
        assertFalse(MainActivity.isLight(0xFF2563EB));
    }
}
