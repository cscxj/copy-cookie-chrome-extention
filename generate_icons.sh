#!/bin/bash
# Generate icons using Python (built-in on macOS)
python3 - <<'EOF'
import struct, zlib, base64

def create_png(size, bg_color, text_color):
    """Create a simple PNG with 'C' letter icon."""
    # PNG signature
    sig = b'\x89PNG\r\n\x1a\n'

    def chunk(name, data):
        c = name + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)

    # IHDR
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)

    # Image data - simple colored square with rounded feel
    rows = []
    r, g, b = bg_color
    tr, tg, tb = text_color

    for y in range(size):
        row = [0]  # filter byte
        for x in range(size):
            # Background
            pr, pg, pb = r, g, b
            # Draw a simple "C" shape in the center
            cx, cy = size // 2, size // 2
            radius = size * 0.35
            inner = size * 0.20
            angle_start = 0.7  # radians where the C gap is
            import math
            dx = x - cx
            dy = y - cy
            dist = math.sqrt(dx*dx + dy*dy)
            if inner < dist < radius:
                angle = math.atan2(dy, dx)
                # Gap on the right side
                if not (-angle_start < angle < angle_start):
                    pr, pg, pb = tr, tg, tb
            row.extend([pr, pg, pb])
        rows.append(bytes(row))

    import zlib
    raw = b''.join(rows)
    idat = zlib.compress(raw)

    png = sig + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')
    return png

import math

sizes = [16, 48, 128]
for size in sizes:
    data = create_png(size, (66, 133, 244), (255, 255, 255))
    with open(f'icons/icon{size}.png', 'wb') as f:
        f.write(data)
    print(f'Created icons/icon{size}.png')
EOF
