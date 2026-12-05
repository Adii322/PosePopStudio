import React from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';

type IconComponent = React.ComponentType<any>;

type Props = {
  icon: IconComponent;
  onPress: () => void;
  label: string;
  active?: boolean;
  disabled?: boolean;
  size?: number;
  variant?: 'surface' | 'glass' | 'soft';
  style?: ViewStyle;
};

export default function StudioIconButton({
  icon: Icon,
  onPress,
  label,
  active = false,
  disabled = false,
  size = 19,
  variant = 'surface',
  style,
}: Props) {
  const iconColor = variant === 'glass' ? '#FFFFFF' : active ? '#377DDA' : '#536B88';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'surface' && styles.surface,
        variant === 'glass' && styles.glass,
        variant === 'soft' && styles.soft,
        active && styles.active,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Icon size={size} color={iconColor} strokeWidth={2.1} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  surface: { backgroundColor: '#FFFFFF', borderColor: '#E5ECF5' },
  glass: { backgroundColor: 'rgba(21, 35, 54, 0.42)', borderColor: 'rgba(255,255,255,0.18)' },
  soft: { backgroundColor: '#EEF5FF', borderColor: '#E1ECFA' },
  active: { backgroundColor: '#E8F2FF', borderColor: '#A9CCF7' },
  pressed: { opacity: 0.78, transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.4 },
});
