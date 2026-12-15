import Foundation

/// Cancels stale context/workspace loads when the user switches context or destination.
enum ShellSession {
    private static let lock = NSLock()
    private static var generation: UInt64 = 0

    @discardableResult
    static func nextGeneration() -> UInt64 {
        lock.lock()
        defer { lock.unlock() }
        generation &+= 1
        return generation
    }

    static func current() -> UInt64 {
        lock.lock()
        defer { lock.unlock() }
        return generation
    }

    static func isCurrent(_ stamp: UInt64) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        return stamp == generation
    }
}
