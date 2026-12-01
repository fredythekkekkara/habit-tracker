import UIKit
import Capacitor
import UserNotifications

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        return true
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }
}

/// Main view controller: registers Tend's native reminder plugin.
class TendViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TendAlarmPlugin())
    }
}

/// Reminders on iOS: scheduled local notifications with Snooze / Move / Done / Dismiss actions.
/// iOS doesn't let apps vibrate continuously from a notification; each reminder rings once and stays on the lock screen.
@objc(TendAlarmPlugin)
public class TendAlarmPlugin: CAPPlugin, CAPBridgedPlugin, UNUserNotificationCenterDelegate {
    public let identifier = "TendAlarmPlugin"
    public let jsName = "TendAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeActions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestNotifications", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openExactAlarmSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openFullScreenSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "test", returnType: CAPPluginReturnPromise),
    ]
    private static let category = "TEND_ALARM"
    private static let queueKey = "tend.alarm.actions"

    override public func load() {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        let snooze = UNNotificationAction(identifier: "snooze", title: "Snooze 10 min", options: [])
        let move = UNNotificationAction(identifier: "move", title: "Move to another time", options: [.foreground])
        let done = UNNotificationAction(identifier: "done", title: "Done", options: [])
        let dismiss = UNNotificationAction(identifier: "dismiss", title: "Dismiss", options: [.destructive])
        let cat = UNNotificationCategory(identifier: Self.category, actions: [snooze, move, done, dismiss], intentIdentifiers: [], options: [.customDismissAction])
        center.setNotificationCategories([cat])
        NotificationCenter.default.addObserver(self, selector: #selector(appBecameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc private func appBecameActive() {
        notifyListeners("alarmAction", data: [:])
    }

    private func millis(_ v: Any?) -> Double {
        if let d = v as? Double { return d }
        if let i = v as? Int { return Double(i) }
        if let n = v as? NSNumber { return n.doubleValue }
        return 0
    }

    private func add(_ a: [String: Any], prefix: String, at overrideAt: Double? = nil) {
        guard let key = a["key"] as? String else { return }
        let date = Date(timeIntervalSince1970: (overrideAt ?? millis(a["at"])) / 1000)
        guard date > Date() else { return }
        let content = UNMutableNotificationContent()
        content.title = (a["title"] as? String) ?? "Reminder"
        content.body = (a["body"] as? String) ?? ""
        content.sound = .default
        content.categoryIdentifier = Self.category
        content.userInfo = ["key": key, "title": content.title, "body": content.body]
        if #available(iOS 15.0, *) { content.interruptionLevel = .timeSensitive }
        let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: prefix + key, content: content, trigger: trigger))
    }

    @objc func schedule(_ call: CAPPluginCall) {
        let alarms = (call.getArray("alarms") ?? []).compactMap { $0 as? [String: Any] }
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { requests in
            let planned = requests.map { $0.identifier }.filter { $0.hasPrefix("p|") }
            center.removePendingNotificationRequests(withIdentifiers: planned)
            // iOS keeps at most 64 pending notifications; leave room for snoozes.
            for a in alarms.prefix(56) { self.add(a, prefix: "p|") }
            call.resolve()
        }
    }

    private func enqueue(_ key: String, _ action: String) {
        var q = UserDefaults.standard.array(forKey: Self.queueKey) as? [[String: Any]] ?? []
        q.append(["key": key, "action": action, "time": Date().timeIntervalSince1970 * 1000])
        UserDefaults.standard.set(q, forKey: Self.queueKey)
    }

    @objc func takeActions(_ call: CAPPluginCall) {
        let q = UserDefaults.standard.array(forKey: Self.queueKey) ?? []
        UserDefaults.standard.set([], forKey: Self.queueKey)
        call.resolve(["actions": q])
    }

    @objc func status(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            call.resolve(["notifications": s.authorizationStatus == .authorized || s.authorizationStatus == .provisional, "platform": "ios"])
        }
    }

    @objc func requestNotifications(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            if !granted { self.openSettings() }
            call.resolve(["granted": granted])
        }
    }

    private func openSettings() {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        }
    }

    @objc func openExactAlarmSettings(_ call: CAPPluginCall) { openSettings(); call.resolve() }
    @objc func openFullScreenSettings(_ call: CAPPluginCall) { openSettings(); call.resolve() }

    @objc func test(_ call: CAPPluginCall) {
        let seconds = Double(call.getInt("seconds") ?? 10)
        let at = Date().timeIntervalSince1970 * 1000 + seconds * 1000
        add(["key": "t|test|\(Int(at))", "title": "Test alarm", "body": "This is how Tend reminders look. Lock the phone to see it on the lock screen."], prefix: "s|", at: at)
        call.resolve()
    }

    // Show reminders even while Tend is open.
    public func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                       withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        if #available(iOS 14.0, *) { completionHandler([.banner, .list, .sound]) } else { completionHandler([.alert, .sound]) }
    }

    public func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                       withCompletionHandler completionHandler: @escaping () -> Void) {
        let info = response.notification.request.content.userInfo
        guard let key = info["key"] as? String else { completionHandler(); return }
        switch response.actionIdentifier {
        case "snooze":
            var a = info as? [String: Any] ?? [:]
            a["key"] = key
            add(a, prefix: "s|", at: Date().timeIntervalSince1970 * 1000 + 10 * 60 * 1000)
        case "move": enqueue(key, "move")
        case "done": enqueue(key, "done")
        case "dismiss", UNNotificationDismissActionIdentifier: enqueue(key, "dismiss")
        default: break // tapped the notification: just opens Tend
        }
        notifyListeners("alarmAction", data: [:])
        completionHandler()
    }
}
