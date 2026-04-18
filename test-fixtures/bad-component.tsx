import React from 'react';

export function BadComponent() {
  return (
    <div>
      {/* IM-001: img without alt */}
      <img src="/logo.png" />
      <img src="/banner.jpg" />

      {/* HD-001: heading skip */}
      <h1>Main Title</h1>
      <h3>Skipped h2</h3>

      {/* KF-001: onClick without keyboard handler */}
      <div onClick={() => alert('clicked')}>Click me</div>
      <span onClick={() => doSomething()}>Tap here</span>

      {/* TYP-001: underlined non-interactive text */}
      <u>This text is underlined but not a link</u>

      {/* IM-002: duplicate aria-labels */}
      <button aria-label="Delete">X</button>
      <button aria-label="Delete">X</button>
      <button aria-label="Delete">X</button>

      {/* TYP-007: inline uppercase on container */}
      <p style={{ textTransform: 'uppercase' }}>
        This is a large block of text that should not be in all caps because it reduces readability.
      </p>

      {/* TYP-006: inline italic on container */}
      <div style={{ fontStyle: 'italic' }}>
        This large block of text should not be italicized as it harms readability.
      </div>

      {/* FM-002: dialog without aria-label */}
      <div role="dialog">
        <h1>Modal Title</h1>
        <p>Content</p>
      </div>

      {/* KF-007: target="_blank" without warning */}
      <a href="https://example.com" target="_blank">External Link</a>
      <a href="https://docs.example.com" target="_blank">Documentation</a>

      {/* IA-010: tab without aria-selected */}
      <div role="tab">Overview</div>
      <div role="tab">Details</div>

      {/* IA-010: switch without aria-checked */}
      <div role="switch">Dark mode</div>
    </div>
  );
}
