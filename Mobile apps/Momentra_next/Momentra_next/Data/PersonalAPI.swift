import Foundation
import FirebaseAuth

enum PersonalWriteResult {
    case confirmed(String)
    case failed(String)
}

enum PersonalAPI {
    static func authorizedRequest(path: String, method: String = "GET", body: Data? = nil, idempotencyKey: String? = nil) async throws -> URLRequest {
        guard let user = Auth.auth().currentUser else {
            throw URLError(.userAuthenticationRequired)
        }
        let token = try await user.getIDToken()
        let url: URL
        if path.contains("?"), let resolved = URL(string: path, relativeTo: APIClient.baseURL) {
            url = resolved.absoluteURL
        } else {
            url = APIClient.baseURL.appendingPathComponent(path)
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(UUID().uuidString, forHTTPHeaderField: "X-Correlation-Id")
        if let idempotencyKey {
            request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        }
        request.httpBody = body
        return request
    }

    static func getJSON(_ path: String) async throws -> [String: Any] {
        let any = try await getJSONAny(path)
        return any as? [String: Any] ?? [:]
    }

    static func getJSONAny(_ path: String) async throws -> Any {
        let request = try await authorizedRequest(path: path)
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            let status = (response as? HTTPURLResponse)?.statusCode ?? -1
            let body = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let message = body.isEmpty ? "PERSONAL_HTTP" : body
            throw NSError(domain: "MomentraNext", code: status, userInfo: [NSLocalizedDescriptionKey: message])
        }
        let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        return obj?["data"] ?? [:]
    }

    static func postJSON(_ path: String, body: [String: Any], idempotencyKey: String) async throws -> [String: Any] {
        let data = try JSONSerialization.data(withJSONObject: body)
        let request = try await authorizedRequest(path: path, method: "POST", body: data, idempotencyKey: idempotencyKey)
        let (resp, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw writeError(resp, status: (response as? HTTPURLResponse)?.statusCode ?? -1)
        }
        let obj = try JSONSerialization.jsonObject(with: resp) as? [String: Any]
        return obj?["data"] as? [String: Any] ?? [:]
    }

    static func patchJSON(_ path: String, body: [String: Any], idempotencyKey: String) async throws -> [String: Any] {
        let data = try JSONSerialization.data(withJSONObject: body)
        let request = try await authorizedRequest(path: path, method: "PATCH", body: data, idempotencyKey: idempotencyKey)
        let (resp, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw writeError(resp, status: (response as? HTTPURLResponse)?.statusCode ?? -1)
        }
        let obj = try JSONSerialization.jsonObject(with: resp) as? [String: Any]
        return obj?["data"] as? [String: Any] ?? [:]
    }

    static func resourceId(from data: [String: Any]) -> String? {
        for key in ["expenseId", "billId", "financialAccountId", "incomeId", "movementId", "observationId", "setupId", "momentId", "activityId", "itemId", "goalId", "milestoneId", "budgetId"] {
            if let value = data[key] as? String, !value.isEmpty { return value }
        }
        return nil
    }

    static func writeError(_ data: Data, status: Int) -> NSError {
        let jsonMessage = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["message"] as? String
        let raw = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines)
        let message: String
        if let jsonMessage, !jsonMessage.isEmpty {
            message = jsonMessage
        } else if let raw, !raw.isEmpty {
            message = raw
        } else {
            message = "PERSONAL_WRITE_HTTP"
        }
        return NSError(domain: "MomentraNext", code: status, userInfo: [NSLocalizedDescriptionKey: message])
    }

    static func writeMessage(_ error: Error, label: String) -> String {
        let text = (error as NSError).localizedDescription
        if text.isEmpty || text == "PERSONAL_WRITE_HTTP" { return "\(label) could not be saved" }
        return text
    }

    static func confirm(_ data: [String: Any], label: String) -> PersonalWriteResult {
        if let id = resourceId(from: data) { return .confirmed(id) }
        return .failed("\(label) response missing resource id — not treated as saved")
    }
}
