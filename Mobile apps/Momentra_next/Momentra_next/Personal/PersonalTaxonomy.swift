import Foundation

struct PersonalSubcategory: Hashable {
    let code: String
    let label: String
    let areaCode: String
}

struct PersonalCategory: Hashable {
    let code: String
    let label: String
    var subcategories: [PersonalSubcategory]
}

enum PersonalTaxonomy {
    static let htmlExpense: [(String, [String])] = [
        ("Food & Dining", ["Groceries", "Dining out", "Coffee & tea", "Food delivery", "Snacks", "Drinks"]),
        ("Home & Living", ["Rent", "Electricity", "Water", "Internet", "Furniture", "Maintenance", "Household supplies"]),
        ("Transport", ["Fuel", "Taxi & rides", "Public transport", "Parking", "Vehicle service", "Tolls"]),
        ("Shopping", ["Clothing", "Electronics", "Accessories", "Personal care", "Footwear"]),
        ("Health & Fitness", ["Gym", "Medicines", "Doctor visits", "Dental care", "Sports equipment", "Supplements", "Wellbeing"]),
        ("Travel", ["Flights", "Hotels", "Train tickets", "Car rental", "Activities", "Travel insurance", "Visa & documents"]),
        ("Entertainment", ["Movies", "Music", "Gaming", "Events", "Streaming", "Hobbies"]),
        ("Education", ["Courses", "Books", "Tuition", "Workshops", "Certifications"]),
        ("Family & People", ["Gifts", "Childcare", "Family support", "Celebrations", "Pet care", "Donations"]),
        ("Bills & Services", ["Mobile", "Insurance", "Subscriptions", "Professional fees", "Bank fees", "Taxes"]),
        ("Work & Career", ["Work equipment", "Software", "Networking", "Professional development", "Workspace"]),
        ("Other", ["Miscellaneous", "Uncategorised"]),
    ]

    static let productionLife: [PersonalCategory] = [
        cat("P1", "Home & Daily Life", [("P1.1", "Home & Housing"), ("P1.2", "Groceries & Essentials"), ("P1.3", "Bills & Utilities"), ("P1.4", "Daily Mobility"), ("P1.5", "Home Maintenance"), ("P1.6", "Daily Services")]),
        cat("P2", "Family & Care", [("P2.1", "Children"), ("P2.2", "Parents & Elders"), ("P2.3", "Partner & Family"), ("P2.4", "Dependents & Support"), ("P2.5", "Pets"), ("P2.6", "Family Occasions")]),
        cat("P3", "Health & Wellbeing", [("P3.1", "Medical & Treatment"), ("P3.2", "Fitness"), ("P3.3", "Mental Wellbeing"), ("P3.4", "Personal Care"), ("P3.5", "Nutrition & Wellness"), ("P3.6", "Preventive Care")]),
        cat("P4", "Lifestyle & Experiences", [("P4.1", "Travel & Holidays"), ("P4.2", "Dining & Going Out"), ("P4.3", "Entertainment"), ("P4.4", "Hobbies & Interests"), ("P4.5", "Events & Experiences"), ("P4.6", "Recreation & Social Life")]),
        cat("P5", "Shopping & Purchases", [("P5.1", "Fashion & Personal Items"), ("P5.2", "Electronics & Gadgets"), ("P5.3", "Home Purchases"), ("P5.4", "Vehicle & Mobility Purchase"), ("P5.5", "Gifts"), ("P5.6", "Other Planned Purchases")]),
        cat("P6", "Education & Growth", [("P6.1", "Education"), ("P6.2", "Courses & Certifications"), ("P6.3", "Skills & Learning"), ("P6.4", "Career Development"), ("P6.5", "Books & Knowledge"), ("P6.6", "Personal Development")]),
        cat("P7", "Money & Commitments", [("P7.1", "Loans & EMIs"), ("P7.2", "Insurance & Protection"), ("P7.3", "Savings"), ("P7.4", "Investments"), ("P7.5", "Taxes & Financial Obligations"), ("P7.6", "Recurring Commitments")]),
        cat("P8", "Future & Milestones", [("P8.1", "Home Ownership"), ("P8.2", "Marriage & Partnership"), ("P8.3", "Career Change"), ("P8.4", "Major Life Goal"), ("P8.5", "Retirement & Long-term Future"), ("P8.6", "Life Transition")]),
    ]

    static func htmlCatsAsCategories() -> [PersonalCategory] {
        htmlExpense.map { label, subs in
            PersonalCategory(code: label, label: label, subcategories: subs.map { PersonalSubcategory(code: $0, label: $0, areaCode: label) })
        }
    }

    private static func cat(_ code: String, _ label: String, _ subs: [(String, String)]) -> PersonalCategory {
        PersonalCategory(code: code, label: label, subcategories: subs.map { PersonalSubcategory(code: $0.0, label: $0.1, areaCode: code) })
    }
}
