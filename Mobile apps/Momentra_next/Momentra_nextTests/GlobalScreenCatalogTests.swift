import Testing
@testable import Momentra_next

struct GlobalScreenCatalogTests {
    @Test func catalogMatchesV11Count() {
        #expect(GlobalScreenCatalog.screens.count == 152)
        #expect(GlobalScreenCatalog.appStates.count == 32)
        #expect(GlobalScreenCatalog.settingIds.count == 9)
        #expect(GlobalScreenCatalog.templates.count == 11)
        #expect(GlobalScreenCatalog.byId("signin") != nil)
        #expect(GlobalScreenCatalog.byId("state-deviceLock") != nil)
        #expect(GlobalScreenCatalog.byId("settings-security") != nil)
        #expect(GlobalScreenCatalog.byId("noGroups") != nil)
        #expect(GlobalScreenCatalog.byId("trip-Pulse") != nil)
        #expect(GlobalScreenCatalog.byId("empty-expenses") != nil)
        #expect(GlobalScreenCatalog.byId("master-index") == nil)
    }

    @Test func categoriesCoverRequiredWorkstreams() {
        let cats = Set(GlobalScreenCatalog.screens.map(\.category))
        #expect(cats.contains("Authentication"))
        #expect(cats.contains("Onboarding"))
        #expect(cats.contains("App states"))
        #expect(cats.contains("Settings"))
        #expect(cats.contains("Feedback"))
        #expect(cats.contains("Group · Empty"))
        #expect(cats.contains("Group · Invitations"))
        #expect(cats.contains("Group · Record states"))
        #expect(GlobalScreenCatalog.screens.filter { $0.view == "groupEmpty" }.count == 55)
        #expect(GlobalScreenCatalog.screens.filter { $0.view == "recordEmpty" }.count == 18)
    }

    @Test func groupNavOnlyOnWorkspaceSurfaces() {
        for entry in GlobalScreenCatalog.screens {
            let show = GlobalScreenCatalog.showsGroupNav(entry)
            let expected = entry.view == "noGroups" || entry.view == "groupEmpty" || entry.view == "recordEmpty"
            #expect(show == expected)
            if entry.category == "Authentication" || entry.category == "Onboarding" || entry.view == "settings" {
                #expect(!show)
            }
        }
    }
}
