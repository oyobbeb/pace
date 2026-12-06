import AppKit

// Draw the Pace monogram at each native icon resolution.
let destination = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
for points in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = points * scale
        let size = CGFloat(pixels)
        let image = NSImage(size: NSSize(width: size, height: size), flipped: false) { _ in
            let transform = NSAffineTransform()
            transform.scale(by: size / 128)
            transform.concat()
            let tile = NSBezierPath(roundedRect: NSRect(x: 6, y: 6, width: 116, height: 116),
                                    xRadius: 26, yRadius: 26)
            NSColor(srgbRed: 0.20, green: 0.20, blue: 0.19, alpha: 1).setFill()
            tile.fill()
            NSColor(srgbRed: 0.98, green: 0.98, blue: 0.96, alpha: 1).setStroke()
            let mark = NSBezierPath()
            mark.move(to: NSPoint(x: 38, y: 33))
            mark.line(to: NSPoint(x: 63, y: 94))
            mark.move(to: NSPoint(x: 74, y: 57))
            mark.line(to: NSPoint(x: 89, y: 94))
            mark.lineWidth = 15
            mark.lineCapStyle = .round
            mark.stroke()
            return true
        }
        let rep = NSBitmapImageRep(data: image.tiffRepresentation!)!
        let suffix = scale == 2 ? "@2x" : ""
        try rep.representation(using: .png, properties: [:])!
            .write(to: destination.appendingPathComponent("icon_\(points)x\(points)\(suffix).png"))
    }
}
