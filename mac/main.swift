// MJ Dates: tells the Events by MJ website which parts of which days are taken, and nothing else.
// Each day gets three marks, for 9-12, 12-5 and 5-10: "x" unavailable, "r" request availability, "-" nothing.
// Titles, places, notes and people are never read into the message, printed or saved.
//   MJDates list    prints the names of the calendars on this Mac, so the right ones can be chosen
//   MJDates check   shows the marks that would be sent, without sending
//   MJDates         sends the days
import EventKit
import Foundation

// Calendar identifiers from "list". A calendar that mixes both people's plans belongs under "request"
struct Settings: Decodable { let unavailable: [String]; let request: [String]; let address: String; let key: String }

func stop(_ why: String) -> Never { FileHandle.standardError.write((why + "\n").data(using: .utf8)!); exit(1) }

let mode = CommandLine.arguments.dropFirst().first ?? "send"
let store = EKEventStore()
let wait = DispatchSemaphore(value: 0)
var allowed = false
store.requestFullAccessToEvents { ok, _ in allowed = ok; wait.signal() }
wait.wait()
// Any failure sends nothing. The website stops showing dates after three days without an update.
if !allowed { stop("Calendar access is off. Turn it on in System Settings, Privacy & Security, Calendars.") }

if mode == "list" {
    for c in store.calendars(for: .event) { print("\(c.calendarIdentifier)\t\(c.title)\t\(c.source.title)\(c.type == .birthday || c.type == .subscription ? "\t(birthday or subscribed)" : "")") }
    exit(0)
}

let file = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/MJ Dates/settings.json")
guard let raw = try? Data(contentsOf: file), let settings = try? JSONDecoder().decode(Settings.self, from: raw), !(settings.unavailable + settings.request).isEmpty else { stop("Settings are missing or incomplete.") }
let chosen = store.calendars(for: .event).filter { (settings.unavailable + settings.request).contains($0.calendarIdentifier) }
if chosen.count != Set(settings.unavailable + settings.request).count { stop("A chosen calendar can't be found, so nothing was sent.") }

var edmonton = Calendar(identifier: .gregorian); edmonton.timeZone = TimeZone(identifier: "America/Edmonton")!
var here = Calendar(identifier: .gregorian); here.timeZone = .current   // all-day events follow the Mac's own time zone

func label(_ d: Date, _ cal: Calendar) -> String {
    let p = cal.dateComponents([.year, .month, .day], from: d)
    return String(format: "%04d-%02d-%02d", p.year!, p.month!, p.day!)
}

let start = edmonton.startOfDay(for: Date()), end = edmonton.date(byAdding: .month, value: 13, to: start)!
let first = label(start, edmonton), final = label(end, edmonton)
let hours = [(9, 12), (12, 17), (17, 22)]
var days: [String: [Character]] = [:]
for event in store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: chosen)) where event.status != .canceled {
    // Birthdays and other reminders leave the day alone: anything that repeats every year, and all-day events that repeat at all
    let yearly = event.recurrenceRules?.contains { $0.frequency == .yearly } ?? false
    if event.calendar.type == .birthday || yearly || (event.isAllDay && (event.hasRecurrenceRules || event.isDetached)) { continue }
    let mark: Character = settings.unavailable.contains(event.calendar.calendarIdentifier) ? "x" : "r"
    let cal = event.isAllDay ? here : edmonton
    let finish = max(event.endDate, event.startDate.addingTimeInterval(60))   // an entry with no length still counts
    var day = cal.startOfDay(for: event.startDate)
    while day <= finish {
        let name = label(day, cal), next = cal.date(byAdding: .day, value: 1, to: day)!
        if name >= first && name <= final && !(event.isAllDay && day == finish) {
            for (n, block) in hours.enumerated() {
                let from = cal.date(bySettingHour: block.0, minute: 0, second: 0, of: day)!, to = cal.date(bySettingHour: block.1, minute: 0, second: 0, of: day)!
                if event.isAllDay || (event.startDate < to && finish > from) {
                    var marks = days[name] ?? ["-", "-", "-"]
                    if marks[n] != "x" { marks[n] = mark }   // unavailable wins
                    days[name] = marks
                }
            }
        }
        day = next
    }
}

if mode == "check" {
    let all = days.values.flatMap { $0 }
    print("\(all.filter { $0 == "x" }.count) blocks unavailable and \(all.filter { $0 == "r" }.count) to request, on \(days.count) days, from \(chosen.count) calendars. The next 21 days with a mark:")
    let soon = label(edmonton.date(byAdding: .day, value: 21, to: start)!, edmonton)
    for (day, marks) in days.sorted(by: { $0.key < $1.key }) where day <= soon { print(day, String(marks)) }
    exit(0)
}

guard let url = URL(string: settings.address), url.scheme == "https" else { stop("The website address must start with https.") }
var request = URLRequest(url: url, timeoutInterval: 60)
request.httpMethod = "POST"
request.setValue("Bearer " + settings.key, forHTTPHeaderField: "Authorization")
request.setValue("application/json", forHTTPHeaderField: "Content-Type")
request.httpBody = try! JSONSerialization.data(withJSONObject: ["days": days.mapValues { String($0) }])
var status = 0
URLSession.shared.dataTask(with: request) { _, response, _ in status = (response as? HTTPURLResponse)?.statusCode ?? 0; wait.signal() }.resume()
wait.wait()
if status != 200 { stop("The website did not accept the update (\(status)).") }
print("Sent \(days.count) days.")
