package com.example.momentra.ui.designsystem

import com.example.momentra.BuildConfig

/** Release-build protection for NR02 developer catalogues. */
object Nr02CatalogueGate {
    val isCatalogueAvailable: Boolean
        get() = BuildConfig.DEBUG

    fun requireCatalogueAvailable() {
        check(isCatalogueAvailable) {
            "NR02 component catalogue is DEBUG-only and must not open in release builds"
        }
    }
}
