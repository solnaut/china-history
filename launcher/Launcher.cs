using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32.SafeHandles;

[assembly: AssemblyTitle("山河纪")]
[assembly: AssemblyProduct("山河纪")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

public static class Launcher
{
    private const string Title = "山河纪";
    private const string HealthPath = "/__shanheji_health";
    private const string Health = "shanheji-ok";
    private const int FirstPort = 18640;
    private const int LastPort = 18655;
    private const string StartupMutex = @"Local\ShanheJi.PortSelection";
    private const string Policy = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https: http:; object-src 'none'; base-uri 'self'";
    private const string Plain = "text/plain; charset=utf-8";
    private const string Html = "text/html; charset=utf-8";
    private static readonly Regex Reserved = new Regex(
        @"^(CON|PRN|AUX|NUL|CLOCK\$|CONIN\$|CONOUT\$|COM[0-9¹²³]|LPT[0-9¹²³])$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static readonly Regex HeadTag = new Regex(@"<head(?=[\s>])[^>]*>", RegexOptions.IgnoreCase);
    private static readonly char[] InvalidName = Path.GetInvalidFileNameChars();
    private static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", Html }, { ".htm", Html }, { ".css", "text/css; charset=utf-8" },
        { ".js", "text/javascript; charset=utf-8" }, { ".mjs", "text/javascript; charset=utf-8" },
        { ".json", "application/json; charset=utf-8" }, { ".svg", "image/svg+xml" },
        { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".jpeg", "image/jpeg" },
        { ".webp", "image/webp" }, { ".gif", "image/gif" }, { ".avif", "image/avif" },
        { ".ico", "image/vnd.microsoft.icon" }, { ".woff", "font/woff" }, { ".woff2", "font/woff2" },
        { ".ttf", "font/ttf" }, { ".otf", "font/otf" }, { ".txt", Plain }, { ".wasm", "application/wasm" },
    };

    [STAThread]
    private static int Main(string[] args)
    {
        return Run(AppDomain.CurrentDomain.BaseDirectory, args);
    }

    public static int Run(string home, string[] args)
    {
        bool noBrowser = Array.IndexOf(args, "--no-browser") >= 0;
        try {
            int explicitPort = 0;
            foreach (string arg in args) {
                if (arg == "--no-browser") continue;
                if (arg.StartsWith("--port=", StringComparison.Ordinal) &&
                    Int32.TryParse(arg.Substring(7), NumberStyles.None, CultureInfo.InvariantCulture, out explicitPort) &&
                    explicitPort >= 1 && explicitPort <= 65535) continue;
                throw new ArgumentException("启动参数无效。请直接双击打开山河纪。");
            }

            home = Path.GetFullPath(home);
            string root = FindRoot(home);
            int port;
            TcpListener listener;
            using (Mutex startup = new Mutex(false, StartupMutex)) {
                try {
                    if (!startup.WaitOne(TimeSpan.FromSeconds(15)))
                        throw new IOException("另一个山河纪正在启动，请稍后重试。");
                } catch (AbandonedMutexException) { }

                try {
                    listener = SelectPort(explicitPort, out port);
                    if (listener != null) {
                        Thread server = new Thread(() => Serve(listener, root, port));
                        server.IsBackground = true;
                        try { server.Start(); }
                        catch { listener.Stop(); throw; }
                    }
                } finally {
                    startup.ReleaseMutex();
                }
            }

            string url = Address(port);
            if (listener == null) {
                if (!noBrowser) OpenBrowser(url);
                return 0;
            }
            try {
                if (noBrowser) Application.Run();
                else RunTray(home, url);
            } finally {
                listener.Stop();
            }
            return 0;
        } catch (Exception error) {
            if (noBrowser) Console.Error.WriteLine(error.Message);
            else MessageBox.Show(error.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }

    private static string FindRoot(string home)
    {
        string parent = Path.GetDirectoryName(home.TrimEnd(Path.DirectorySeparatorChar));
        var candidates = new List<string> { Path.Combine(home, "app"), home, Path.Combine(home, "dist") };
        if (parent != null) candidates.Add(Path.Combine(parent, "dist"));
        foreach (string folder in candidates) {
            string root = Path.GetFullPath(folder).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
            string index = Path.Combine(root, "index.html");
            if (File.Exists(index) && IsSafePath(index)) return root;
        }
        throw new IOException("找不到可安全读取的离线页面。请保留整个便携文件夹，或在项目内运行 npm run build。");
    }

    private static string Address(int port)
    {
        return "http://127.0.0.1:" + port.ToString(CultureInfo.InvariantCulture) + "/";
    }

    private static TcpListener SelectPort(int explicitPort, out int port)
    {
        if (explicitPort != 0) {
            port = explicitPort;
            if (IsRunning(port)) return null;
            TcpListener requested = Bind(port);
            if (requested == null) throw new IOException("指定的本机端口 " + port + " 正被占用。");
            return requested;
        }

        string local = Environment.GetEnvironmentVariable("LOCALAPPDATA");
        if (String.IsNullOrEmpty(local)) local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string state = Path.Combine(local, "ShanheJi", "port.txt");
        if (File.Exists(state)) {
            if (!Int32.TryParse(File.ReadAllText(state).Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out port) ||
                port < FirstPort || port > LastPort)
                throw new IOException("访问端口记录无效。请检查 " + state);
            if (IsRunning(port)) return null;
            TcpListener remembered = Bind(port);
            if (remembered == null)
                throw new IOException("本机端口 " + port + " 正被其他程序使用。请释放该端口后重试，以继续读取原地址的浏览器记录。");
            return remembered;
        }

        for (port = FirstPort; port <= LastPort; port++) {
            if (IsRunning(port)) {
                SavePort(state, port);
                return null;
            }
        }
        for (port = FirstPort; port <= LastPort; port++) {
            TcpListener listener = Bind(port);
            if (listener == null) continue;
            try { SavePort(state, port); }
            catch { listener.Stop(); throw; }
            return listener;
        }
        throw new IOException("本机端口 18640–18655 全部被占用。请释放一个端口后重试。");
    }

    private static void SavePort(string file, int port)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(file));
        string pending = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try {
            File.WriteAllText(pending, port.ToString(CultureInfo.InvariantCulture), Encoding.ASCII);
            File.Move(pending, file);
        } finally {
            File.Delete(pending);
        }
    }

    private static bool IsRunning(int port)
    {
        try {
            var request = (HttpWebRequest)WebRequest.Create(Address(port).TrimEnd('/') + HealthPath);
            request.Proxy = null;
            request.AllowAutoRedirect = false;
            request.KeepAlive = false;
            request.Timeout = 250;
            request.ReadWriteTimeout = 250;
            using (var response = (HttpWebResponse)request.GetResponse()) {
                if (response.StatusCode != HttpStatusCode.OK || response.ContentLength != Health.Length) return false;
                using (var stream = response.GetResponseStream())
                using (var reader = new BinaryReader(stream, Encoding.ASCII))
                    return Encoding.ASCII.GetString(reader.ReadBytes(Health.Length)) == Health;
            }
        } catch (WebException) { return false; }
        catch (IOException) { return false; }
    }

    private static TcpListener Bind(int port)
    {
        var listener = new TcpListener(IPAddress.Loopback, port);
        try {
            listener.ExclusiveAddressUse = true;
            listener.Start(32);
            return listener;
        } catch (SocketException) {
            listener.Stop();
            return null;
        }
    }

    private static void OpenBrowser(string url)
    {
        try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
        catch (Exception) { MessageBox.Show("请在浏览器地址栏打开 " + url, Title); }
    }

    private static void RunTray(string home, string url)
    {
        Application.EnableVisualStyles();
        Icon icon = Assembly.GetEntryAssembly() == typeof(Launcher).Assembly
            ? Icon.ExtractAssociatedIcon(Application.ExecutablePath)
            : File.Exists(Path.Combine(home, "shanheji.ico"))
                ? new Icon(Path.Combine(home, "shanheji.ico"), SystemInformation.SmallIconSize)
                : (Icon)SystemIcons.Application.Clone();
        using (icon)
        using (var context = new ApplicationContext())
        using (var menu = new ContextMenuStrip())
        using (var bold = new Font(menu.Font, FontStyle.Bold))
        using (var tray = new NotifyIcon()) {
            var open = menu.Items.Add("打开 山河纪", null, delegate { OpenBrowser(url); });
            open.Font = bold;
            menu.Items.Add("复制访问地址", null, delegate {
                try { Clipboard.SetDataObject(url, true, 5, 80); }
                catch (ExternalException) { MessageBox.Show(url, "访问地址"); }
            });
            menu.Items.Add("退出程序", null, delegate { context.ExitThread(); });
            tray.Text = Title;
            tray.Icon = icon;
            tray.ContextMenuStrip = menu;
            tray.DoubleClick += delegate { OpenBrowser(url); };
            tray.Visible = true;
            try {
                OpenBrowser(url);
                tray.ShowBalloonTip(2500, Title, "已在本机打开。可从系统托盘再次打开或退出。", ToolTipIcon.Info);
                Application.Run(context);
            } finally {
                tray.Visible = false;
            }
        }
    }

    private static void Serve(TcpListener listener, string root, int port)
    {
        var slots = new SemaphoreSlim(32);
        for (;;) {
            TcpClient client;
            try { client = listener.AcceptTcpClient(); }
            catch (SocketException) { return; }
            catch (InvalidOperationException) { return; }
            if (!slots.Wait(0)) {
                client.Close();
                continue;
            }
            ThreadPool.QueueUserWorkItem(delegate {
                using (client) {
                    try { Respond(client.GetStream(), root, port); }
                    catch (IOException) { }
                    catch (SocketException) { }
                    finally { slots.Release(); }
                }
            });
        }
    }

    private static string ReadHeader(NetworkStream stream)
    {
        var buffer = new byte[16384];
        int length = 0;
        var clock = Stopwatch.StartNew();
        while (length < buffer.Length) {
            int remaining = 3000 - (int)clock.ElapsedMilliseconds;
            if (remaining <= 0) return null;
            stream.ReadTimeout = remaining;
            int count = stream.Read(buffer, length, buffer.Length - length);
            if (count == 0) return null;
            int start = Math.Max(0, length - 3);
            length += count;
            for (int i = start; i <= length - 4; i++) {
                if (buffer[i] == 13 && buffer[i + 1] == 10 && buffer[i + 2] == 13 && buffer[i + 3] == 10)
                    return Encoding.GetEncoding(28591).GetString(buffer, 0, i);
            }
        }
        return null;
    }

    private static void Respond(NetworkStream stream, string root, int port)
    {
        stream.WriteTimeout = 5000;
        string header = ReadHeader(stream);
        if (header == null) return;
        string[] lines = header.Split(new[] { "\r\n" }, StringSplitOptions.None);
        string[] request = lines[0].Split(' ');
        bool head = request[0] == "HEAD";
        if (request.Length != 3 || (request[2] != "HTTP/1.1" && request[2] != "HTTP/1.0")) {
            SendText(stream, "400 Bad Request", "", head);
            return;
        }

        string host = null;
        for (int i = 1; i < lines.Length; i++) {
            int colon = lines[i].IndexOf(':');
            if (colon > 0 && lines[i].Substring(0, colon).Equals("Host", StringComparison.OrdinalIgnoreCase)) {
                string value = lines[i].Substring(colon + 1).Trim();
                if (host != null || (value != "127.0.0.1:" + port && !(port == 80 && value == "127.0.0.1"))) {
                    SendText(stream, "403 Forbidden", "", head);
                    return;
                }
                host = value;
            }
        }
        if (host == null && request[2] == "HTTP/1.1") {
            SendText(stream, "400 Bad Request", "", head);
            return;
        }
        if (!head && request[0] != "GET") {
            SendText(stream, "405 Method Not Allowed", "", false, "Allow: GET, HEAD\r\n");
            return;
        }

        string target = request[1].Split('?')[0];
        if (target == HealthPath) {
            SendText(stream, "200 OK", Health, head);
            return;
        }
        if (target.Length == 0 || target[0] != '/' || target.StartsWith("//", StringComparison.Ordinal)) {
            SendText(stream, "403 Forbidden", "", head);
            return;
        }
        foreach (char ch in target) {
            if (ch <= 32 || ch > 126 || ch == '#') {
                SendText(stream, "403 Forbidden", "", head);
                return;
            }
        }
        string path = Uri.UnescapeDataString(target);
        if (path.StartsWith("//", StringComparison.Ordinal)) {
            SendText(stream, "403 Forbidden", "", head);
            return;
        }
        string relative = path.Substring(1).TrimEnd('/');
        foreach (string segment in relative.Split('/')) {
            if (relative.Length == 0) break;
            if (segment.Length == 0 || segment.IndexOfAny(InvalidName) >= 0 || segment.Contains("%") ||
                segment.EndsWith(".", StringComparison.Ordinal) || segment.EndsWith(" ", StringComparison.Ordinal) ||
                Reserved.IsMatch(segment.Split('.')[0].TrimEnd(' '))) {
                SendText(stream, "403 Forbidden", "", head);
                return;
            }
        }

        string index = Path.Combine(root, "index.html");
        string file = relative.Length == 0 ? index : Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar));
        try {
            if (!IsSafePath(file)) {
                SendText(stream, "403 Forbidden", "", head);
                return;
            }
            bool fallback = !File.Exists(file) || path.EndsWith("/", StringComparison.Ordinal) && relative.Length > 0;
            if (fallback && Path.HasExtension(file)) {
                SendText(stream, "404 Not Found", "", head);
                return;
            }
            if (fallback) file = index;
            using (FileStream content = OpenSafeFile(file)) {
                if (fallback) {
                    using (var reader = new StreamReader(content, Encoding.UTF8)) {
                        // Vite emits relative asset URLs, including when the page is served at a nested route.
                        string page = HeadTag.Replace(reader.ReadToEnd(), match => match.Value + "<base href=\"/\">", 1);
                        SendText(stream, "200 OK", page, head, "", Html);
                    }
                } else {
                    string type;
                    if (!Mime.TryGetValue(Path.GetExtension(file), out type)) type = "application/octet-stream";
                    SendHeader(stream, "200 OK", type, content.Length, "");
                    if (!head) content.CopyTo(stream);
                }
            }
        } catch (UnauthorizedAccessException) {
            SendText(stream, "403 Forbidden", "", head);
        } catch (FileNotFoundException) {
            SendText(stream, "404 Not Found", "", head);
        } catch (DirectoryNotFoundException) {
            SendText(stream, "404 Not Found", "", head);
        } catch (PathTooLongException) {
            SendText(stream, "403 Forbidden", "", head);
        }
    }

    private static bool IsSafePath(string file)
    {
        for (string part = file; !String.IsNullOrEmpty(part); part = Path.GetDirectoryName(part)) {
            try {
                if ((File.GetAttributes(part) & FileAttributes.ReparsePoint) != 0) return false;
            } catch (FileNotFoundException) { }
            catch (DirectoryNotFoundException) { }
        }
        return true;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint GetFinalPathNameByHandle(SafeFileHandle file, StringBuilder path, uint capacity, uint flags);

    private static FileStream OpenSafeFile(string file)
    {
        if (!IsSafePath(file)) throw new UnauthorizedAccessException();
        var content = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);
        try {
            var resolved = new StringBuilder(4096);
            uint length = GetFinalPathNameByHandle(content.SafeFileHandle, resolved, (uint)resolved.Capacity, 0);
            if (length == 0 || length >= resolved.Capacity) throw new UnauthorizedAccessException();
            string finalPath = resolved.ToString();
            if (finalPath.StartsWith(@"\\?\UNC\", StringComparison.OrdinalIgnoreCase))
                finalPath = @"\\" + finalPath.Substring(8);
            else if (finalPath.StartsWith(@"\\?\", StringComparison.Ordinal))
                finalPath = finalPath.Substring(4);
            if (!String.Equals(file, finalPath, StringComparison.OrdinalIgnoreCase)) throw new UnauthorizedAccessException();
            return content;
        } catch {
            content.Dispose();
            throw;
        }
    }

    private static void SendText(NetworkStream stream, string status, string text, bool head, string extra = "", string type = Plain)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(text);
        SendHeader(stream, status, type, bytes.Length, extra);
        if (!head && bytes.Length > 0) stream.Write(bytes, 0, bytes.Length);
    }

    private static void SendHeader(NetworkStream stream, string status, string type, long length, string extra)
    {
        byte[] bytes = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type +
            "\r\nContent-Length: " + length.ToString(CultureInfo.InvariantCulture) +
            "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" +
            "Content-Security-Policy: " + Policy + "\r\n" + extra + "\r\n");
        stream.Write(bytes, 0, bytes.Length);
    }
}
