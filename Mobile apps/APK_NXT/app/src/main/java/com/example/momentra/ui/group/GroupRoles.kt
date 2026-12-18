package com.example.momentra.ui.group

/**
 * V8.9 display map. Stored participant codes stay compatible.
 */
object GroupRoles {
    const val html = "momentra screens/group/Momentra_Group_V8_9_Roles_Privileges_Functional_Contract.docx"
    val labels = listOf("Owner", "Moderator", "Member", "Viewer", "Guest")
    val writeRoles = listOf("Owner", "Moderator", "Member", "Viewer")
    val duties = listOf("Treasurer", "Event Host", "Coordinator", "Content Moderator", "Membership Manager")
    val peopleSteps = listOf("People", "Guests", "Privileges", "Member details")
    const val peopleTitle = "People & permissions"
    const val guestCopy = "Guest is a participant, not a login role."
    const val ownerOnly = "Only the owner can change roles, duties, or membership."
    const val viewerCopy = "Viewers can add supported new records and cannot edit existing shared records."
    const val guestPortal = "Public guest RSVP is not available in the team app. Team invites stay /j/{code}."

    fun displayLabel(roleCode: String?, isGuest: Boolean = false): String {
        if (isGuest) return "Guest"
        return when (roleCode?.trim()?.uppercase()?.replace('-', '_')?.replace(' ', '_')) {
            "ORGANIZER", "ORGANISER", "OWNER" -> "Owner"
            "CO_ORGANIZER", "CO_ORGANISER", "MODERATOR" -> "Moderator"
            "OBSERVER", "VIEWER" -> "Viewer"
            "GUEST" -> "Guest"
            else -> "Member"
        }
    }

    fun storedCode(label: String): String = when (label.trim()) {
        "Owner" -> "ORGANIZER"
        "Moderator" -> "CO_ORGANIZER"
        "Viewer" -> "OBSERVER"
        else -> "PARTICIPANT"
    }

    fun dutyCode(label: String): String = when (label.trim()) {
        "Treasurer" -> "TREASURER"
        "Event Host" -> "EVENT_HOST"
        "Coordinator" -> "COORDINATOR"
        "Content Moderator" -> "CONTENT_MODERATOR"
        "Membership Manager" -> "MEMBERSHIP_MANAGER"
        else -> label.trim().uppercase().replace(' ', '_')
    }

    fun dutyLabel(code: String): String = when (code.trim().uppercase()) {
        "TREASURER" -> "Treasurer"
        "EVENT_HOST" -> "Event Host"
        "COORDINATOR" -> "Coordinator"
        "CONTENT_MODERATOR" -> "Content Moderator"
        "MEMBERSHIP_MANAGER" -> "Membership Manager"
        else -> code
    }
}
