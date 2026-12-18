import Foundation

enum GroupWriteResult {
    case confirmed(String, [String: Any])
    case failed(String)
}

enum GroupAPI {
    static func getJSON(_ path: String) async throws -> [String: Any] {
        try await PersonalAPI.getJSON(path)
    }

    static func postJSON(_ path: String, body: [String: Any], idempotencyKey: String) async throws -> [String: Any] {
        try await PersonalAPI.postJSON(path, body: body, idempotencyKey: idempotencyKey)
    }

    static func patchJSON(_ path: String, body: [String: Any], idempotencyKey: String) async throws -> [String: Any] {
        try await PersonalAPI.patchJSON(path, body: body, idempotencyKey: idempotencyKey)
    }

    static func deleteJSON(_ path: String, idempotencyKey: String) async throws -> [String: Any] {
        let request = try await PersonalAPI.authorizedRequest(path: path, method: "DELETE", idempotencyKey: idempotencyKey)
        let (resp, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw PersonalAPI.writeError(resp, status: (response as? HTTPURLResponse)?.statusCode ?? -1)
        }
        let obj = try JSONSerialization.jsonObject(with: resp) as? [String: Any]
        return obj?["data"] as? [String: Any] ?? [:]
    }

    static func confirm(_ data: [String: Any], label: String) -> GroupWriteResult {
        for key in ["momentId", "expenseId", "contributionId", "settlementId", "planningItemId", "bookingId", "taskId", "pollId", "memoryId", "attendanceId", "milestoneId", "participantId", "inviteCode", "budgetId", "groupUpdateId", "weddingRecordId", "groupVendorId", "groupRecordId", "livingRuleId"] {
            if let value = data[key] as? String, !value.isEmpty { return .confirmed(value, data) }
        }
        return .failed("\(label) response missing resource id — not treated as saved")
    }

    static func writeMessage(_ error: Error, label: String) -> String {
        PersonalAPI.writeMessage(error, label: label)
    }
}
