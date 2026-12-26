// Deneme için: fareyi verilen noktaya götürür, "tik" denirse tıklar.
import CoreGraphics
import Foundation
let a = CommandLine.arguments, p = CGPoint(x: Double(a[1])!, y: Double(a[2])!)
func post(_ t: CGEventType, _ q: CGPoint) { CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: q, mouseButton: .left)?.post(tap: .cghidEventTap); usleep(60000) }
for i in 0...12 { post(.mouseMoved, CGPoint(x: p.x - 60 + Double(i) * 5, y: p.y)) }
if a.count > 3 {
    post(.leftMouseDown, p)
    if a[3] == "surukle" { for i in 1...20 { post(.leftMouseDragged, CGPoint(x: p.x - Double(i) * 8, y: p.y - Double(i) * 6)) }; post(.leftMouseUp, CGPoint(x: p.x - 160, y: p.y - 120)) } else { post(.leftMouseUp, p) }
}
