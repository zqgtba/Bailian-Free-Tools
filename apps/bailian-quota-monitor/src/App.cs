using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Reflection;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Start {
 public static readonly bool Probe=Environment.GetCommandLineArgs().Skip(1).SequenceEqual(new[]{"--self-test"});
 public static readonly string Root=Probe ? Path.Combine(Path.GetTempPath(),"Bailian-test-"+Guid.NewGuid().ToString("N")) : Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 public static string dir=Path.Combine(Root,"BailianMeter");
 public static byte[] Bytes(string n){using(var f=Assembly.GetExecutingAssembly().GetManifestResourceStream(n))using(var b=new MemoryStream()){f.CopyTo(b);return b.ToArray();}}
 public static string Read(string n){return Encoding.UTF8.GetString(Bytes(n));}
 [System.Runtime.InteropServices.DllImport("user32.dll")]static extern bool SetProcessDPIAware();
 [STAThread] static void Main(){
 if(Probe)Environment.ExitCode=2;
 #if TEST
 dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"trial");
 #endif
 try{
 SetProcessDPIAware();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
 Directory.CreateDirectory(dir);
 AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{string n=new AssemblyName(e.Name).Name;return n=="Microsoft.Web.WebView2.WinForms"||n=="Microsoft.Web.WebView2.Core"?Assembly.Load(Bytes(n+".dll")):null;};
 string dll=Path.Combine(dir,"WebView2Loader.dll");var binary=Bytes("loader");
 if(!File.Exists(dll)||!File.ReadAllBytes(dll).SequenceEqual(binary))File.WriteAllBytes(dll,binary);
 Run();
 }catch(Exception e){Fail(e);}
 }
 [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
 static void Run(){CoreWebView2Environment.SetLoaderDllFolderPath(dir);Application.Run(new MonitorForm());}
 public static void Fail(Exception ex){
 if(Probe){Environment.ExitCode=3;Application.Exit();return;}
 #if TEST
 File.WriteAllText(Path.Combine(dir,"error.txt"),ex.ToString());Application.Exit();
 #else
 MessageBox.Show("启动失败。请确认 Microsoft Edge WebView2 运行时可用。\r\n"+ex.Message,"百炼额度助手");
 #endif
 }
}
class PageData{public bool login{get;set;} public int[] totals{get;set;} public string[][] rows{get;set;}}
class Snapshot{public string[][] rows{get;set;} public string time{get;set;} public bool seed{get;set;}}
class MonitorForm:Form {
 const string URL="https://bailian.console.aliyun.com/cn-beijing/costing-balance/free-quota";
 readonly WebView2 ui=new WebView2(),web=new WebView2();
 readonly Panel login=new Panel();
 readonly Label host=new Label();
 readonly JavaScriptSerializer json=new JavaScriptSerializer();
 readonly Timer clock=new Timer(){Interval=1000};
 readonly string cache=Path.Combine(Start.dir,"last.json"),pref=Path.Combine(Start.dir,"interval.txt");
 readonly string reader=Start.Read("reader");
 Snapshot last;int minutes=5;bool busy=false,paused=false,ready=false,closing=false;
 DateTime next=DateTime.MaxValue;
 string status="正在启动",state="busy";
 public MonitorForm(){
 Text="百炼额度助手";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
 StartPosition=FormStartPosition.CenterScreen;MinimumSize=new Size(860,540);
 Size=new Size(Math.Min(1220,Screen.PrimaryScreen.WorkingArea.Width),Math.Min(820,Screen.PrimaryScreen.WorkingArea.Height));
 BackColor=Color.White;Font=new Font("Microsoft YaHei UI",10);
 ui.Dock=web.Dock=login.Dock=DockStyle.Fill;
 var bar=new Panel(){Dock=DockStyle.Top,Height=48,BackColor=Color.FromArgb(236,245,245)};
 var back=new Button(){Text="返回看板",Width=109,Dock=DockStyle.Left};
 var done=new Button(){Text="完成登录并同步",Width=164,Dock=DockStyle.Right};
 var home=new Button(){Text="重新打开额度页",Width=150,Dock=DockStyle.Right};
 host.Dock=DockStyle.Fill;host.TextAlign=ContentAlignment.MiddleCenter;host.ForeColor=Color.DarkSlateGray;
 bar.Controls.AddRange(new Control[]{host,back,done,home});
 login.Controls.Add(web);login.Controls.Add(bar);Controls.Add(login);Controls.Add(ui);ui.BringToFront();
 back.Click+=(s,e)=>{login.Hide();Publish();};
 home.Click+=(s,e)=>web.CoreWebView2.Navigate(URL);
 done.Click+=async(s,e)=>{login.Hide();await RefreshData();};
 FormClosing+=(s,e)=>{closing=true;clock.Stop();};
 Shown+=async(s,e)=>{try{await Init();}catch(Exception ex){Start.Fail(ex);Close();}};
 }
 static bool Safe(string url){Uri u;return Uri.TryCreate(url,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&(u.Host.EndsWith(".aliyun.com",StringComparison.OrdinalIgnoreCase)||u.Host=="aliyun.com"||u.Host.EndsWith(".alibabacloud.com",StringComparison.OrdinalIgnoreCase));}
 async Task Init(){
 #if TEST
 Action<string> log=x=>File.AppendAllText(Path.Combine(Start.dir,"trace.txt"),DateTime.Now.TimeOfDay+" "+x+"\n");
 log("init");
 #endif
 try{last=json.Deserialize<Snapshot>(File.ReadAllText(cache));if(last.seed||last.rows==null||last.rows.Any(x=>x.Length!=7))last=null;}catch{last=null;}
 if(last==null)last=new Snapshot{seed=true,rows=new string[0][],time="尚未同步"};
 if(File.Exists(pref)){int n;if(int.TryParse(File.ReadAllText(pref),out n)&&new[]{0,1,5,15,30}.Contains(n))minutes=n;}
 var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Start.dir,"Profile"));
 #if TEST
 log("env");
 #endif
 await ui.EnsureCoreWebView2Async(env);await web.EnsureCoreWebView2Async(env);
 #if TEST
 log("webviews");
 ui.CoreWebView2.NavigationStarting+=(s,e)=>log("nav "+e.Uri.Substring(0,Math.Min(24,e.Uri.Length)));
 ui.CoreWebView2.NavigationCompleted+=async(s,e)=>{log("navDone "+e.IsSuccess);log(await ui.ExecuteScriptAsync("[document.title,typeof prepare,document.body.innerText.slice(0,100),location.href.slice(0,50)]"));};
 #endif
 login.Hide();
 var w=web.CoreWebView2;
 w.Settings.IsWebMessageEnabled=false;w.Settings.IsPasswordAutosaveEnabled=false;
 w.Settings.AreHostObjectsAllowed=false;
 w.NavigationStarting+=(s,e)=>{
 #if TEST
 if(e.Uri.StartsWith("data:text/html"))return;
 #endif
 if(!Safe(e.Uri)&&e.Uri!="about:blank")e.Cancel=true;
 #if TEST
 log("destination "+new Uri(e.Uri).Host+" blocked "+e.Cancel);
 #endif
 };
 w.SourceChanged+=(s,e)=>{Uri u;if(Uri.TryCreate(w.Source,UriKind.Absolute,out u))host.Text="阿里云登录   ·   "+u.Host;};
 w.NewWindowRequested+=(s,e)=>{e.Handled=true;if(Safe(e.Uri)&&login.Visible)w.Navigate(e.Uri);};
 ui.CoreWebView2.Settings.AreDefaultContextMenusEnabled=false;
 ui.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled=false;
 ui.CoreWebView2.NavigationStarting+=(s,e)=>{if(e.Uri!="about:blank"&&!e.Uri.StartsWith("data:text/html"))e.Cancel=true;};
 ui.CoreWebView2.NewWindowRequested+=(s,e)=>e.Handled=true;
 ui.CoreWebView2.WebMessageReceived+=async(s,e)=>{
 #if TEST
 log("message "+e.Source.Substring(0,Math.Min(50,e.Source.Length)));
 #endif
 if(e.Source!="about:blank")return;
 var cmd=e.TryGetWebMessageAsString();
 if(cmd=="ready"&&!ready){ready=true;Publish(true);
 #if TEST
 await Test();
 #else
 clock.Tick+=async(a,b)=>{if(!busy&&!paused&&!login.Visible&&DateTime.UtcNow>=next)await RefreshData();};
 clock.Start();
 if(last.seed){
 paused=true;state="warn";status="首次使用请点击「登录阿里云」，登录后点「完成登录并同步」。";Publish();
 }else await RefreshData();
 if(Start.Probe){
  try{
   bool ok=false;
   for(int i=0;i<100&&!ok;i++){
    await Task.Delay(200);
    ok=await ui.ExecuteScriptAsync("!!(snapshot.seed && !items.length && document.querySelector(\"#status\").textContent.includes(\"登录\"))")=="true";
   }
   if(ok){
    
    using(var f=File.Create("preview.png"))await ui.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
    Environment.ExitCode=0;
   }
  }catch{Environment.ExitCode=4;}
  Close();return;
 }

 #endif
 }else if(cmd=="login"&&!busy){login.Show();login.BringToFront();web.Focus();if(string.IsNullOrEmpty(w.Source)||w.Source=="about:blank"||w.Source.StartsWith(URL)||!Safe(w.Source))w.Navigate(URL);}
 else if(cmd=="refresh")await RefreshData();
 else if(cmd.StartsWith("delay:")){int m;if(int.TryParse(cmd.Substring(6),out m)&&new[]{0,1,5,15,30}.Contains(m)){
 minutes=m;try{File.WriteAllText(pref,m.ToString());}catch{}Schedule();Publish();}}
 else if(cmd.StartsWith("copy:")&&cmd.Length<250){try{Clipboard.SetText(cmd.Substring(5));}catch{}}
 };
 ui.NavigateToString(Start.Read("ui").Replace("/*UNITS*/",Start.Read("units")));
 }
 void Schedule(){next=minutes==0||paused?DateTime.MaxValue:DateTime.UtcNow.AddMinutes(minutes);}
 void Publish(bool full=false){
 if(!ready||closing)return;
 ui.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{state,status,busy,minutes,deadline=busy||next==DateTime.MaxValue?0L:new DateTimeOffset(next).ToUnixTimeMilliseconds(),snapshot=full?last:null}));
 }
 async Task<PageData> Read(string mode,int group=0,int page=1){
 string code=reader+"("+json.Serialize(new{mode,group,page})+")";
 var value=await web.ExecuteScriptAsync(code);
 var data=value=="null"?null:json.Deserialize<PageData>(value);
 if(data!=null&&data.login){paused=true;throw new InvalidDataException("请点击「登录阿里云」，在百炼页点击「立即登录」后完成同步。");}
 return data;
 }
 async Task Navigate(){
 var t=new TaskCompletionSource<bool>();
 EventHandler<CoreWebView2NavigationCompletedEventArgs> cb=(s,e)=>{if(e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)t.TrySetResult(e.IsSuccess);};
 web.CoreWebView2.NavigationCompleted+=cb;
 try{
 web.CoreWebView2.Navigate(URL);
 if(await Task.WhenAny(t.Task,Task.Delay(35000))!=t.Task||!await t.Task)throw new InvalidDataException("未能打开额度页，请检查网络或点击登录。");
 }finally{web.CoreWebView2.NavigationCompleted-=cb;}
 }
 async Task<string[][]> Collect(){
 PageData meta=null;
 for(int k=0;k<110&&!closing;k++){
 if(k>3&&Safe(web.CoreWebView2.Source)&&!web.CoreWebView2.Source.StartsWith("https://bailian.console.aliyun.com/")){paused=true;throw new InvalidDataException("请点击「登录阿里云」，在官方页面登录后点「完成登录并同步」。");}
 meta=await Read("count");
 if(meta!=null&&meta.totals.Sum()>0)break;
 await Task.Delay(300);
 }
 if(meta==null||meta.totals.Sum()==0){paused=true;throw new InvalidDataException("未读到额度列表，请打开登录页检查登录状态、访问权限或页面。");}
 var rows=new List<string[]>();var seen=new HashSet<string>();
 for(int g=0;g<=1;g++){
 int n=meta.totals[g];if(n==0)continue;
 if(g==1){await Read("switch",g);await Task.Delay(400);}
 for(int page=1,got=0;got<n;page++){
 status="正在读取"+(g==0?"可用额度":"已用尽或过期额度")+"  ·  "+got+" / "+n;Publish();
 PageData p=null;
 for(int i=0;i<45&&!closing;i++){
 p=await Read("read",g,page);
 if(p!=null&&p.rows.Length>0&&!seen.Contains(p.rows[0][0]))break;
 p=null;await Task.Delay(250);
 }
 if(p==null||!meta.totals.SequenceEqual(p.totals))throw new InvalidDataException("列表未完整加载或数量已变化，请重新刷新。");
 foreach(var row in p.rows){if(row.Length!=7||!seen.Add(row[0]))throw new InvalidDataException("发现重复或不完整的模型记录，请重新刷新。");rows.Add(row);}
 got+=p.rows.Length;
 if(got>n||got<n&&await Read("next",g,page)==null)throw new InvalidDataException("分页数量与控制台不符，已保留上次记录。");
 if(got<n)await Task.Delay(210);
 }
 }
 return rows.ToArray();
 }
 async Task RefreshData(){
 if(busy||closing)return;
 busy=true;paused=false;state="busy";status="正在连接百炼控制台…";Publish();
 bool fresh=false;
 try{
 await Navigate();var rows=await Collect();
 last=new Snapshot{time=DateTime.UtcNow.AddHours(8).ToString("yyyy-MM-dd HH:mm:ss"),rows=rows};
 state="ok";status="已同步";fresh=true;
 try{File.WriteAllText(cache+".tmp",json.Serialize(last));if(File.Exists(cache))File.Replace(cache+".tmp",cache,null);else File.Move(cache+".tmp",cache);}
 catch{status="已同步，缓存写入失败";}
 }catch(InvalidDataException ex){state="warn";status=ex.Message;}
 catch{state="warn";status="同步中断，请检查网络或重新登录。";}
 finally{busy=false;Schedule();Publish(fresh);}
 }
 #if TEST
 async Task Test(){
 try{
 File.AppendAllText(Path.Combine(Start.dir,"trace.txt"),"started tests\n");
 await Task.Delay(800);
 last.rows=Enumerable.Range(1,15).Select(i=>new[]{"demo-"+i,"测试模型",i>12?"0":"1","2",i==1?"month":"2099-01-01",i>12?"old":"active","已开启"}).ToArray();
 Publish(true);
 var data=json.Serialize(last.rows);
 var test=Start.Read("mock").Replace("/*DATA*/",data);
 web.NavigateToString(test);await Task.Delay(700);
 File.AppendAllText(Path.Combine(Start.dir,"trace.txt"),await web.ExecuteScriptAsync("[document.body.innerText.slice(0,100),location.origin]")+"\n");
 var rows=await Collect();
 if(json.Serialize(rows)!=data)throw new Exception("mismatch");
 string res=await ui.ExecuteScriptAsync(Start.Read("check"));
 File.WriteAllText(Path.Combine(Start.dir,"test.txt"),rows.Length+" "+res);
 using(var f=File.Create(Path.Combine(Start.dir,"screen.png")))await ui.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);

 Close();
 }catch(Exception ex){Start.Fail(ex);}
 }
 #endif
}
