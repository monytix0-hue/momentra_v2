import Foundation

/// V8.9 display map. Stored participant codes stay compatible.
enum GroupRoles {
    static let html = "momentra screens/group/Momentra_Group_V8_9_Roles_Privileges_Functional_Contract.docx"
    static let labels = ["Owner", "Moderator", "Member", "Viewer", "Guest"]
    static let writeRoles = ["Owner", "Moderator", "Member", "Viewer"]
    static let duties = ["Treasurer", "Event Host", "Coordinator", "Content Moderator", "Membership Manager"]
    static let peopleSteps = ["People", "Guests", "Privileges", "Member details"]
    static let peopleTitle = "People & permissions"
    static let guestCopy = "Guest is a participant, not a login role."
    static let ownerOnly = "Only the owner can change roles, duties, or membership."
    static let viewerCopy = "Viewers can add supported new records and cannot edit existing shared records."
    static let guestPortal = "Public guest RSVP is not available in the team app. Team invites stay /j/{code}."

    static func displayLabel(_ roleCode: String?, isGuest: Bool = false) -> String {
        if isGuest { return "Guest" }
        switch (roleCode ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased().replacingOccurrences(of: "-", with: "_").replacingOccurrences(of: " ", with: "_") {
        case "ORGANIZER", "ORGANISER", "OWNER": return "Owner"
        case "CO_ORGANIZER", "CO_ORGANISER", "MODERATOR": return "Moderator"
        case "OBSERVER", "VIEWER": return "Viewer"
        case "GUEST": return "Guest"
        default: return "Member"
        }
    }

    static func storedCode(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines) {
        case "Owner": return "ORGANIZER"
        case "Moderator": return "CO_ORGANIZER"
        case "Viewer": return "OBSERVER"
        default: return "PARTICIPANT"
        }
    }

    static func dutyCode(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines) {
        case "Treasurer": return "TREASURER"
        case "Event Host": return "EVENT_HOST"
        case "Coordinator": return "COORDINATOR"
        case "Content Moderator": return "CONTENT_MODERATOR"
        case "Membership Manager": return "MEMBERSHIP_MANAGER"
        default: return label.trimmingCharacters(in: .whitespacesAndNewlines).uppercased().replacingOccurrences(of: " ", with: "_")
        }
    }

    static func dutyLabel(_ code: String) -> String {
        switch code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "TREASURER": return "Treasurer"
        case "EVENT_HOST": return "Event Host"
        case "COORDINATOR": return "Coordinator"
        case "CONTENT_MODERATOR": return "Content Moderator"
        case "MEMBERSHIP_MANAGER": return "Membership Manager"
        default: return code
        }
    }
}
