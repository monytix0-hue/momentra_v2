import Foundation

struct MeBootstrapDTO: Decodable {
    let userId: String
    let displayName: String?
    let email: String?
    let firebaseUid: String?
    let capabilities: [String]?
    let supportedContexts: [String]?
    let featureFlags: [String: AnyCodable]?
    let activeMoments: ActiveMomentsDTO?
}

struct ActiveMomentsDTO: Decodable {
    let personal: [BootstrapMomentDTO]?
    let group: [BootstrapMomentDTO]?
    let business: [BootstrapMomentDTO]?
}

struct BootstrapMomentDTO: Decodable, Equatable {
    let momentId: String
    let title: String?
    let status: String?
    let momentTypeCode: String?
    let domainCode: String?
    let participantCount: Int?
}

struct SuccessEnvelope<T: Decodable>: Decodable {
    let data: T
    let correlationId: String?
}

struct BootstrapIdentity: Equatable {
    let userId: String
    let displayName: String?
    let email: String?
    let firebaseUid: String?
    let capabilities: [String]
    let supportedContexts: [String]
    let businessRuntimeActive: Bool
    let groupMoments: [BootstrapMomentDTO]
    let businessMoments: [BootstrapMomentDTO]
}

extension MeBootstrapDTO {
    func toIdentity() -> BootstrapIdentity {
        let flags = featureFlags ?? [:]
        let bizRaw = flags["BIZ_V1_RUNTIME"]?.value ?? flags["bizV1Runtime"]?.value
        let bizActive: Bool
        switch bizRaw {
        case let b as Bool: bizActive = b
        case let s as String: bizActive = s.lowercased() == "true"
        default: bizActive = false
        }
        return BootstrapIdentity(
            userId: userId,
            displayName: displayName,
            email: email,
            firebaseUid: firebaseUid,
            capabilities: capabilities ?? [],
            supportedContexts: (supportedContexts?.isEmpty == false)
                ? (supportedContexts ?? [])
                : ["personal", "group", "business"],
            businessRuntimeActive: bizActive,
            groupMoments: activeMoments?.group ?? [],
            businessMoments: activeMoments?.business ?? []
        )
    }
}

/// Minimal AnyCodable for feature flag maps.
struct AnyCodable: Decodable, Equatable {
    let value: Any

    init(_ value: Any) { self.value = value }

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let b = try? container.decode(Bool.self) { value = b; return }
        if let i = try? container.decode(Int.self) { value = i; return }
        if let d = try? container.decode(Double.self) { value = d; return }
        if let s = try? container.decode(String.self) { value = s; return }
        value = NSNull()
    }

    static func == (lhs: AnyCodable, rhs: AnyCodable) -> Bool {
        String(describing: lhs.value) == String(describing: rhs.value)
    }
}
