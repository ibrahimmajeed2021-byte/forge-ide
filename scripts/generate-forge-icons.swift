/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import AppKit
import ImageIO
import UniformTypeIdentifiers

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let source = root.appendingPathComponent("src/vs/workbench/browser/media/code-icon.svg")
guard let icon = NSImage(contentsOf: source) else {
	throw CocoaError(.fileReadCorruptFile, userInfo: [NSURLErrorKey: source])
}

func render(_ size: Int) -> NSBitmapImageRep {
	let bitmap = NSBitmapImageRep(
		bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8,
		samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0
	)!
	NSGraphicsContext.saveGraphicsState()
	defer { NSGraphicsContext.restoreGraphicsState() }
	NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
	icon.draw(in: NSRect(x: 0, y: 0, width: size, height: size))
	return bitmap
}

func writePng(_ size: Int, to destination: URL) throws {
	let png = render(size).representation(using: .png, properties: [:])!
	try png.write(to: destination, options: .atomic)
}

func writeIco(_ sizes: [Int], to destination: URL) throws {
	let data = NSMutableData()
	guard let writer = CGImageDestinationCreateWithData(data, UTType.ico.identifier as CFString, sizes.count, nil) else {
		throw CocoaError(.fileWriteUnknown, userInfo: [NSURLErrorKey: destination])
	}
	for size in sizes {
		CGImageDestinationAddImage(writer, render(size).cgImage!, nil)
	}
	guard CGImageDestinationFinalize(writer) else {
		throw CocoaError(.fileWriteUnknown, userInfo: [NSURLErrorKey: destination])
	}
	try (data as Data).write(to: destination, options: .atomic)
}

func writeIcns(to destination: URL) throws {
	let scratch = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
	let iconset = scratch.appendingPathComponent("Forge.iconset")
	try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)
	defer { try? FileManager.default.removeItem(at: scratch) }

	for size in [16, 32, 128, 256, 512] {
		try writePng(size, to: iconset.appendingPathComponent("icon_\(size)x\(size).png"))
		try writePng(size * 2, to: iconset.appendingPathComponent("icon_\(size)x\(size)@2x.png"))
	}

	let output = scratch.appendingPathComponent("Forge.icns")
	let iconutil = Process()
	iconutil.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
	iconutil.arguments = ["-c", "icns", iconset.path, "-o", output.path]
	try iconutil.run()
	iconutil.waitUntilExit()
	guard iconutil.terminationStatus == 0 else {
		throw CocoaError(.fileWriteUnknown, userInfo: [NSURLErrorKey: destination])
	}
	try Data(contentsOf: output).write(to: destination, options: .atomic)
}

let resources = root.appendingPathComponent("resources")
try writeIcns(to: resources.appendingPathComponent("darwin/code.icns"))
try writePng(1024, to: resources.appendingPathComponent("linux/code.png"))
try writePng(70, to: resources.appendingPathComponent("win32/code_70x70.png"))
try writePng(150, to: resources.appendingPathComponent("win32/code_150x150.png"))
try writePng(192, to: resources.appendingPathComponent("server/code-192.png"))
try writePng(512, to: resources.appendingPathComponent("server/code-512.png"))
try writeIco([16, 32, 48, 256], to: resources.appendingPathComponent("win32/code.ico"))
try writeIco([16, 24, 32, 48, 64], to: resources.appendingPathComponent("server/favicon.ico"))
