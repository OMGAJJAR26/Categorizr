import {
  Baby, BookOpen, Bookmark, Boxes, Brush, Briefcase, Bus, Calculator, Car, Cloud, Coffee, Droplets,
  Dumbbell, Film, Flower2, Folder, Fuel, Gamepad2, Gavel, Gift, GraduationCap, Heart, HeartPulse,
  Home, Hotel, Landmark, Laptop, Layers, Megaphone, Music, Package, Paperclip, ParkingCircle,
  PawPrint, Pill, Pizza, Plane, Receipt, Scissors, Shapes, Shield, Shirt, ShoppingBag,
  ShoppingBasket, Smartphone, Sofa, Sparkles, Star, Tag, Ticket, Truck, Users, Utensils,
  Wallet, Wifi, Wine, Wrench, Zap,
} from "lucide-react";
import { categoryChipColor, categoryIconKey } from "../../utils/categoryIcons";

// Keys come from utils/categoryIcons.js (lucide icon names in kebab-case).
const ICONS = {
  baby: Baby, "book-open": BookOpen, bookmark: Bookmark, boxes: Boxes, brush: Brush, briefcase: Briefcase,
  bus: Bus, calculator: Calculator, car: Car, cloud: Cloud, coffee: Coffee, droplets: Droplets,
  dumbbell: Dumbbell, film: Film, "flower-2": Flower2, folder: Folder, fuel: Fuel, "gamepad-2": Gamepad2,
  gavel: Gavel, gift: Gift, "graduation-cap": GraduationCap, heart: Heart, "heart-pulse": HeartPulse,
  home: Home, hotel: Hotel, landmark: Landmark, laptop: Laptop, layers: Layers, megaphone: Megaphone,
  music: Music, package: Package, paperclip: Paperclip, "parking-circle": ParkingCircle,
  "paw-print": PawPrint, pill: Pill, pizza: Pizza, plane: Plane, receipt: Receipt, scissors: Scissors,
  shapes: Shapes, shield: Shield, shirt: Shirt, "shopping-bag": ShoppingBag,
  "shopping-basket": ShoppingBasket, smartphone: Smartphone, sofa: Sofa, sparkles: Sparkles, star: Star,
  tag: Tag, ticket: Ticket, truck: Truck, users: Users, utensils: Utensils, wallet: Wallet, wifi: Wifi,
  wine: Wine, wrench: Wrench, zap: Zap,
};

// The icon tile for an expense category: the icon and colour both come from the name, so any
// category (even one the user just made up) gets one without being set up anywhere.
const CategoryChip = ({ name, className = "w-14 h-14" }) => {
  const Icon = ICONS[categoryIconKey(name)] || Tag;
  const { bg, fg } = categoryChipColor(name);
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 rounded-2xl inline-flex items-center justify-center ${className}`}
      style={{ backgroundColor: bg, color: fg }}
    >
      <Icon size={26} strokeWidth={2} />
    </span>
  );
};

export default CategoryChip;
