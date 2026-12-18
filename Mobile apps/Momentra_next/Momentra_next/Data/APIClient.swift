import Foundation
import FirebaseAuth

enum APIClient {
    static var baseURL: URL {
        #if DEBUG
        if let override = ProcessInfo.processInfo.environment["MOMENTRA_DEBUG_API_BASE_URL"]?
            .trimmingCharacters(in: .whitespacesAndNewlines),
           !override.isEmpty {
            let normalized = override.hasSuffix("/") ? override : override + "/"
            if let url = URL(string: normalized),
               let scheme = url.scheme?.lowercased(),
               scheme == "https" || (scheme == "http" && ["127.0.0.1", "localhost"].contains(url.host ?? "")) {
                return url
            }
        }
        #endif
        let raw = Bundle.main.object(forInfoDictionaryKey: "MomentraAPIBaseURL") as? String
            ?? "https://api.momentra.tech/"
        let normalized = raw.hasSuffix("/") ? raw : raw + "/"
        return URL(string: normalized)!
    }

    static func getMe() async throws -> BootstrapIdentity {
        guard let user = Auth.auth().currentUser else {
            throw URLError(.userAuthenticationRequired)
        }
        let token = try await user.getIDToken()
        var request = URLRequest(url: baseURL.appendingPathComponent("v1/me"))
        request.httpMethod = "GET"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(UUID().uuidString, forHTTPHeaderField: "X-Correlation-Id")

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }
        guard (200..<300).contains(http.statusCode) else {
            throw NSError(
                domain: "MomentraNext",
                code: http.statusCode,
                userInfo: [NSLocalizedDescriptionKey: "BOOTSTRAP_HTTP_\(http.statusCode)"]
            )
        }
        let envelope = try JSONDecoder().decode(SuccessEnvelope<MeBootstrapDTO>.self, from: data)
        return envelope.data.toIdentity()
    }
}
