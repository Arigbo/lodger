
import { 
  Sparkles, 
  Sofa, 
  Wifi, 
  Car, 
  Dumbbell, 
  Utensils, 
  ShieldCheck, 
  Sun, 
  Zap, 
  PawPrint, 
  WashingMachine, 
  Trees, 
  Flame, 
  Waves,
  Droplets,
  BatteryCharging,
  Gauge,
  Bath,
  CookingPot,
  Fence,
  type LucideIcon,
} from 'lucide-react';

export const AMENITY_ICONS: Record<string, LucideIcon> = {
  // Property.ts values
  "Borehole water": Droplets,
  "Generator or inverter": BatteryCharging,
  "Prepaid meter": Gauge,
  "Own toilet and bathroom": Bath,
  "Own kitchen": CookingPot,
  "Fenced and gated": Fence,
  "Security guard": ShieldCheck,
  "Furnished": Sofa,
  "Wi-Fi": Wifi,
  "In-unit Laundry": WashingMachine, // WashingMachine might not exist in old lucide versions, fallback to Sparkles if error
  "Pet Friendly": PawPrint,
  "Parking Spot": Car,
  "Gym Access": Dumbbell,
  "Rooftop Access": Sun,
  "Dishwasher": Utensils,
  "All Utilities Included": Zap,
  "Secure Entry": ShieldCheck,
  "Private Yard": Trees,

  // Fallbacks for potential old data or AmenitiesStep.tsx mismatches
  "Kitchen": Utensils,
  "Furniture": Sofa,
  "Bathroom": Sparkles, // No specific icon easy to map without import check
  "Bedroom": Sparkles,
  "WiFi": Wifi,
  "Parking": Car,
  "AC": Flame, // Or generic
  "Gym": Dumbbell,
  "Pool": Waves,
  "Balcony": Sun,
};

export const DEFAULT_ICON = Sparkles;
