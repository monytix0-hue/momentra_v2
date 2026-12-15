package com.example.momentra.ui.shell

import java.util.concurrent.atomic.AtomicLong

/**
 * Cancels stale context/workspace loads when the user switches context or destination.
 * Callers stamp work with [nextGeneration] and abandon results when [isCurrent] is false.
 */
object ShellSession {
    private val generation = AtomicLong(0L)

    fun nextGeneration(): Long = generation.incrementAndGet()

    fun current(): Long = generation.get()

    fun isCurrent(stamp: Long): Boolean = stamp == generation.get()
}
