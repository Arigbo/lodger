/** Property types landlords can choose, most common near Nigerian campuses first. */
export const PROPERTY_TYPES = [
    {
        value: "Self Contain",
        label: "Self-contain",
        description: "One room that is bedroom and living area, with its own toilet, bathroom and cooking space."
    },
    {
        value: "Hostel",
        label: "Hostel room",
        description: "A room in a building of student rooms, often with shared toilets, bathrooms or kitchen."
    },
    {
        value: "Flat",
        label: "Flat / apartment",
        description: "A unit in a building with separate bedroom(s), a sitting room, kitchen and bathroom."
    },
    {
        value: "Studio",
        label: "Studio",
        description: "One open room for sleeping, living and cooking, with a separate bathroom."
    },
    {
        value: "Duplex",
        label: "Duplex",
        description: "A home over two floors connected by an indoor staircase."
    },
    {
        value: "Bungalow",
        label: "Bungalow",
        description: "A single-storey house."
    },
    {
        value: "Terrace",
        label: "Terrace",
        description: "A house in a row that shares side walls with its neighbours."
    },
    {
        value: "Townhouse",
        label: "Townhouse",
        description: "A narrow house over several floors, usually in a row or estate."
    },
    {
        value: "House",
        label: "House",
        description: "A standalone house."
    }
] as const;

/** The values above, for form validation. */
export const PROPERTY_TYPE_VALUES = PROPERTY_TYPES.map((t) => t.value) as unknown as readonly [
    (typeof PROPERTY_TYPES)[number]['value'],
    ...(typeof PROPERTY_TYPES)[number]['value'][],
];

/** Types no longer offered (they don't fit student homes) that older listings may still have. */
type LegacyPropertyType = "BHK" | "Penthouse" | "Mansion";

export type PropertyType = (typeof PROPERTY_TYPES)[number]['value'] | LegacyPropertyType;
