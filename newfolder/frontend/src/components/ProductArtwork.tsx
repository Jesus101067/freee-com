import React from 'react';
import {
  Headphones,
  Monitor,
  Coffee,
  Utensils,
  Keyboard,
  Footprints,
  Backpack,
  BookOpen,
  Dumbbell,
  Sparkles,
  Watch,
  Package,
} from 'lucide-react';

interface ProductArtworkProps {
  iconType: string;
  accentColor: string;
  brand: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  iconType,
  accentColor,
  brand,
  size = 'md',
}) => {
  const iconClass =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-28 h-28' : 'w-20 h-20';

  const renderIcon = () => {
    switch (iconType) {
      case 'headphones':
        return <Headphones className={iconClass} strokeWidth={1.5} />;
      case 'monitor':
        return <Monitor className={iconClass} strokeWidth={1.5} />;
      case 'coffee':
        return <Coffee className={iconClass} strokeWidth={1.5} />;
      case 'kitchen':
        return <Utensils className={iconClass} strokeWidth={1.5} />;
      case 'keyboard':
        return <Keyboard className={iconClass} strokeWidth={1.5} />;
      case 'shoes':
        return <Footprints className={iconClass} strokeWidth={1.5} />;
      case 'backpack':
        return <Backpack className={iconClass} strokeWidth={1.5} />;
      case 'book':
        return <BookOpen className={iconClass} strokeWidth={1.5} />;
      case 'sports':
        return <Dumbbell className={iconClass} strokeWidth={1.5} />;
      case 'beauty':
        return <Sparkles className={iconClass} strokeWidth={1.5} />;
      case 'watch':
        return <Watch className={iconClass} strokeWidth={1.5} />;
      default:
        return <Package className={iconClass} strokeWidth={1.5} />;
    }
  };

  if (size === 'sm') {
    return (
      <div
        className="w-16 h-16 rounded-md flex items-center justify-center shrink-0 text-white shadow-inner"
        style={{
          background: `linear-gradient(135deg, ${accentColor} 0%, #334155 100%)`,
        }}
      >
        {renderIcon()}
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden rounded-md select-none"
      style={{
        background: `radial-gradient(circle at 30% 25%, ${accentColor}18 0%, #f8fafc 70%)`,
      }}
    >
      <div
        className="p-5 rounded-2xl shadow-sm border border-black/5 text-white transition-transform duration-300 group-hover:scale-105"
        style={{
          background: `linear-gradient(135deg, ${accentColor} 0%, #1e293b 100%)`,
        }}
      >
        {renderIcon()}
      </div>
      <span className="mt-2.5 text-[11px] font-semibold tracking-widest uppercase text-slate-500">
        {brand}
      </span>
    </div>
  );
};
