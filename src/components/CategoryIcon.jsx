import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { categoryIcon } from '@/data/categoryIcons';

/* One storefront category's custom line icon on its soft tile
   (data/categoryIcons.js — same set as the website). */
export default function CategoryIcon({ id, box = 40, size = 22 }) {
  const icon = categoryIcon(id);
  return (
    <View
      style={{
        width: box,
        height: box,
        borderRadius: 12,
        backgroundColor: icon.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke={icon.color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icon.shapes.map((s, i) =>
          s.d ? (
            <Path key={i} d={s.d} fill={s.fill ? icon.color : 'none'} />
          ) : (
            <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill ? icon.color : 'none'} />
          ),
        )}
      </Svg>
    </View>
  );
}

/* A category's line icon on its own, sized and coloured like a lucide icon
   (size, strokeWidth, color), for places that take an `Icon` component —
   e.g. the homepage's quick categories. */
export function CategoryLineIcon({ id, size = 24, strokeWidth = 2, color = '#000' }) {
  const icon = categoryIcon(id);
  return (
    <Svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icon.shapes.map((s, i) =>
        s.d ? (
          <Path key={i} d={s.d} fill={s.fill ? color : 'none'} />
        ) : (
          <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill ? color : 'none'} />
        ),
      )}
    </Svg>
  );
}

/* Beauty: a lipstick — the lucide Sparkles it replaced read as the AI badge. */
export const BeautyIcon = (props) => <CategoryLineIcon id="Beauty & Makeup" {...props} />;
