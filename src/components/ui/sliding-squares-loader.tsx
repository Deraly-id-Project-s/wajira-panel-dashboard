import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SlidingSquaresLoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Size in pixels (default: 40) */
  size?: number;
  /** Color of the loader (default: #ff3b47) */
  color?: string;
  /** Speed multiplier (default: 1) */
  speedMultiplier?: number;
}

/**
 * Reusable SlidingSquaresLoader component styled after react-spinners SlidingSquaresLoader.
 * Implemented with pure CSS keyframes for zero external runtime dependency.
 */
export function SlidingSquaresLoader({
  size = 40,
  color = '#ff3b47',
  speedMultiplier = 1,
  className,
  style,
  ...props
}: SlidingSquaresLoaderProps) {
  const squareSize = Math.max(4, Math.round(size * 0.42));
  const duration = `${1.6 / speedMultiplier}s`;
  const stepDelay = `${0.4 / speedMultiplier}s`;

  const containerStyle = {
    '--ss-size': `${size}px`,
    '--ss-square': `${squareSize}px`,
    '--ss-offset': `${size - squareSize}px`,
    width: size,
    height: size,
    ...style,
  } as React.CSSProperties;

  const baseSquareStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: squareSize,
    height: squareSize,
    borderRadius: Math.max(2, Math.round(squareSize * 0.15)),
    backgroundColor: color,
    animation: `sliding-squares-loader-anim ${duration} infinite ease-in-out`,
  };

  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn('inline-block relative shrink-0', className)}
      style={containerStyle}
      {...props}
    >
      <span style={{ ...baseSquareStyle, animationDelay: '0s' }} />
      <span style={{ ...baseSquareStyle, animationDelay: `-${stepDelay}`, opacity: 0.85 }} />
      <span style={{ ...baseSquareStyle, animationDelay: `-${0.8 / speedMultiplier}s`, opacity: 0.65 }} />
    </div>
  );
}
