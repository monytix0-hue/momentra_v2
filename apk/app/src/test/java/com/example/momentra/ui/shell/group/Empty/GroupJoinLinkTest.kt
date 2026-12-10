package com.example.momentra.ui.shell.empty.group

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class GroupJoinLinkTest {
    @Test
    fun parsesShortDisplayPathAndCustomScheme() {
        assertEquals("abcdhkmn", GroupJoinLink.parse("momentra.tech/j/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("https://momentra.tech/j/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("momentra://j/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("abcdhkmn"))
    }

    @Test
    fun parsesHttpsInviteLanding() {
        assertEquals("abcdhkmn", GroupJoinLink.parse("https://momentra.tech/j/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("https://www.momentra.tech/join/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("https://momentra.app/j/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("https://www.momentra.app/join/abcdhkmn"))
        assertEquals("abcdhkmn", GroupJoinLink.parse("https://momentra-v2.web.app/j/abcdhkmn"))
    }

    @Test
    fun inviteLinkHelpersUseHttps() {
        assertEquals("https://momentra.tech/j/abcdhkmn", GroupInviteLink.displayPath("abcdhkmn"))
        assertEquals("https://momentra.tech/j/abcdhkmn", GroupInviteLink.qrPayload("ABCDHKMN"))
        assertEquals("https://momentra.tech/j/abcdhkmn", GroupInviteLink.copyText("abcdhkmn"))
    }

    @Test
    fun rejectsJwtPayloads() {
        val jwt =
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.abc"
        assertNull(GroupJoinLink.parse(jwt))
        assertNull(GroupJoinLink.parse("https://api.example.com/join?token=$jwt"))
    }

    @Test
    fun rejectsCompanyInvitePaths() {
        assertNull(GroupJoinLink.parse("https://momentra.tech/c/abcdhkmn"))
        assertNull(GroupJoinLink.parse("momentra://c/abcdhkmn"))
        assertNull(GroupJoinLink.parse("https://momentra.tech/company/abcdhkmn"))
    }
}
