import React from 'react';

/**
 * ShinyText Component
 * Renders rock-solid, 100% legible, crisp typography with zero clipping and zero opacity glitches.
 */
export default function ShinyText({
  text,
  children,
  className = '',
  speed,
  disabled,
  ...props
}) {
  const content = text !== undefined ? text : children;

  return (
    <span className={`inline-block select-none ${className}`} {...props}>
      {content}
    </span>
  );
}
