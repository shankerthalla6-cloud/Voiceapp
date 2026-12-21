import {
  Phone,
  MessageSquare,
  MessageCircle,
  Camera,
  MapPin,
  Music,
  PlayCircle,
  Mail,
  Calendar,
  Globe,
  Clock,
  Calculator,
  Settings,
  StickyNote,
  Image,
  Instagram,
  Car,
  CloudSun,
  Users,
  Folder,
  ShoppingBag,
  Hash,
  Terminal,
  Smartphone,
} from "lucide-react";
import { AppIconKey } from "../types";

interface AppIconGlyphProps {
  icon: AppIconKey;
  className?: string;
}

export function AppIconGlyph({ icon, className = "w-5 h-5" }: AppIconGlyphProps) {
  switch (icon) {
    case "phone":
      return <Phone className={className} />;
    case "message":
      return <MessageSquare className={className} />;
    case "whatsapp":
      return <MessageCircle className={className} />;
    case "camera":
      return <Camera className={className} />;
    case "map":
      return <MapPin className={className} />;
    case "music":
      return <Music className={className} />;
    case "video":
      return <PlayCircle className={className} />;
    case "mail":
      return <Mail className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "globe":
      return <Globe className={className} />;
    case "clock":
      return <Clock className={className} />;
    case "calculator":
      return <Calculator className={className} />;
    case "settings":
      return <Settings className={className} />;
    case "notes":
      return <StickyNote className={className} />;
    case "image":
      return <Image className={className} />;
    case "instagram":
      return <Instagram className={className} />;
    case "car":
      return <Car className={className} />;
    case "cloud-sun":
      return <CloudSun className={className} />;
    case "users":
      return <Users className={className} />;
    case "folder":
      return <Folder className={className} />;
    case "shopping-bag":
      return <ShoppingBag className={className} />;
    case "hash":
      return <Hash className={className} />;
    case "terminal":
      return <Terminal className={className} />;
    default:
      return <Smartphone className={className} />;
  }
}
