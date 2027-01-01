export const steps = [
    { id: 1, name: 'Basic Info', fields: ['title', 'type', 'price', 'currency', 'rentPeriod', 'monthlyInstalments', 'cautionFee', 'leaseMonths', 'bedrooms', 'bathrooms'] },
    { id: 2, name: 'Location', fields: ['address', 'country', 'city', 'state', 'zip', 'school'] },
    { id: 3, name: 'Amenities & Rules', fields: ['amenities', 'rules'] },
    { id: 4, name: 'Lease Template', fields: ['leaseTemplate'] },
    // Photos aren't form fields: they upload as soon as they're chosen.
    { id: 5, name: 'Media', fields: [] },
    { id: 6, name: 'Description', fields: ['description'] },
    { id: 7, name: 'Review & Submit', fields: [] }
];

export const MAX_VIDEO_SIZE = 50000000; // 50MB
