using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

partial class MonitorForm {
 public static readonly string Data=Path.Combine(Start.Root,"QwenCodeFree");
 readonly string keyFile=Path.Combine(Data,"bailian.bin"), history=Path.Combine(Data,"sessions.json"), blockedFile=Path.Combine(Data,"exhausted.json");
 readonly string defaultFolder=Start.Probe?"Demo":Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"Qwen Code Free");
 Process agent;
 bool running;
 bool cancelled;
 string key="";
 HashSet<string> blocked=new HashSet<string>();
 void Post(object message){if(!closing)ui.CoreWebView2.PostWebMessageAsJson(json.Serialize(message));}
 void Report(string s){Post(new{kind="notice",text=s});}
 void WriteAgent(object m){
  if(agent==null||agent.HasExited)throw new IOException("引擎已停止，请重启软件。");
  pipe.WriteLine(json.Serialize(m));
 }
 void Config(){WriteAgent(new{kind="config",key,snapshot=state=="ok"?last:null,blocked=blocked.ToArray()});Post(new{kind="key",exists=key.Length>0,blocked=blocked.ToArray()});}
 void UpdateSnapshot(){if(agent!=null&&!agent.HasExited)WriteAgent(new{kind="snapshot",snapshot=state=="ok"?last:null});}
 void Save(string f,string text){File.WriteAllText(f+".tmp",text);if(File.Exists(f))File.Replace(f+".tmp",f,null);else File.Move(f+".tmp",f);}
 void InitAgent(){
  try{
   if(!Start.Probe)Directory.CreateDirectory(defaultFolder);
   if(File.Exists(keyFile))try{key=Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(keyFile),null,DataProtectionScope.CurrentUser));}catch{Report("无法解密原密钥，请重新配置。");}
   if(File.Exists(blockedFile))try{blocked=new HashSet<string>(json.Deserialize<string[]>(File.ReadAllText(blockedFile)));}catch{}
   object data=null;
   if(File.Exists(history))try{data=json.DeserializeObject(File.ReadAllText(history));}catch{Report("无法读取上次会话。");}
   Post(new{kind="init",folder=defaultFolder,data});
   string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"runtime");
   if(!File.Exists(Path.Combine(dir,"node.exe")))dir=AppDomain.CurrentDomain.BaseDirectory;
   var info=new ProcessStartInfo(Path.Combine(dir,"node.exe"),"src/bridge.mjs"){
    WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
   foreach(string k in new[]{"NODE_OPTIONS","DASHSCOPE_API_KEY","OPENAI_API_KEY","QWEN_HOME","FREE_ENDPOINT","NODE_TLS_REJECT_UNAUTHORIZED"})info.EnvironmentVariables.Remove(k);
   info.EnvironmentVariables["PATH"]=dir+";"+info.EnvironmentVariables["PATH"];
   agent=new Process(){StartInfo=info,EnableRaisingEvents=true};
   agent.OutputDataReceived+=(s,e)=>{if(e.Data!=null&&!closing)try{BeginInvoke((Action)(()=>OnAgent(e.Data)));}catch(InvalidOperationException){}};
   agent.ErrorDataReceived+=(s,e)=>{};
   agent.Exited+=(s,e)=>{if(!closing)try{BeginInvoke((Action)(()=>{running=false;Post(new{kind="done",cancelled=true});Report("引擎已退出，请重新启动软件。");}));}catch(InvalidOperationException){}};
   agent.Start();agent.BeginOutputReadLine();agent.BeginErrorReadLine();
   pipe=new StreamWriter(agent.StandardInput.BaseStream,new UTF8Encoding(false)){AutoFlush=true};
   Config();
  }catch(Exception ex){Report("引擎启动失败 · "+ex.Message);}
 }
 StreamWriter pipe;
 void OnAgent(string line){
  if(closing)return;
  try{
   var msg=json.Deserialize<Dictionary<string,object>>(line);
   var kind=msg["kind"] as string;
   if(kind=="done")running=false;
   if(kind=="switch"){blocked.Add((string)msg["id"]);Save(blockedFile,json.Serialize(blocked.ToArray()));}
   Post(msg);
  }catch{Report("无法处理引擎消息。");}
 }
 void EndAgent(){
  try{if(agent!=null&&!agent.HasExited){WriteAgent(new{kind="exit"});pipe.Close();}}catch{}
 }
 static byte[] ProtectKey(string value){
  return ProtectedData.Protect(Encoding.UTF8.GetBytes(value),null,DataProtectionScope.CurrentUser);
 }
 void ProbeProtection(){
  var sample=Guid.NewGuid().ToString();
  File.WriteAllBytes(keyFile,ProtectKey(sample));
  var cipher=File.ReadAllBytes(keyFile);
  if(Encoding.UTF8.GetString(cipher).Contains(sample)||Encoding.UTF8.GetString(ProtectedData.Unprotect(cipher,null,DataProtectionScope.CurrentUser))!=sample)throw new InvalidDataException();
  File.Delete(keyFile);
 }
 void KeyDialog(){
  using(var box=new Form(){Text="北京地域 · 百炼普通 API Key",Font=Font,ClientSize=new Size(550,227),StartPosition=FormStartPosition.CenterParent,MinimizeBox=false,MaximizeBox=false,FormBorderStyle=FormBorderStyle.FixedDialog}){
   var label=new Label(){Text="请使用与额度助手相同账号的普通 API Key。请先在百炼确认用完即停已开启。\\n仅当前 Windows 用户可解密，密钥不写入会话或源码。".Replace("\\n","\r\n"),Bounds=new Rectangle(18,14,520,69)};
   var input=new TextBox(){UseSystemPasswordChar=true,Bounds=new Rectangle(20,85,504,34),MaxLength=4096};
   var note=new Label(){Text=key.Length>0?"已有本机密钥，输入新密钥可替换。":"支持 sk- 和 sk-ws- 普通密钥。保存后首次发送时验证。",Bounds=new Rectangle(18,125,520,38),ForeColor=Color.DarkSlateGray};
   var save=new Button(){Text="加密保存",Bounds=new Rectangle(397,174,126,36)};
   var cancel=new Button(){Text="取消",Bounds=new Rectangle(289,174,98,36),DialogResult=DialogResult.Cancel};
   var clear=new Button(){Text="移除本机密钥",Bounds=new Rectangle(18,174,151,36),Visible=key.Length>0};
   save.Click+=(s,e)=>{
    var value=input.Text.Trim();
    if(!ValidKey(value)){note.Text="请完整粘贴 sk- 或 sk-ws- 密钥，不含引号和空格，套餐密钥不适用。";return;}
    try{var encoded=ProtectKey(value);
     File.WriteAllBytes(keyFile,encoded);key=value;Config();box.Close();}catch{note.Text="密钥保存失败，请检查本机存储。";}
   };
   clear.Click+=(s,e)=>{if(MessageBox.Show(box,"从本机移除密钥？不会删除云端密钥。","移除",MessageBoxButtons.YesNo)==DialogResult.Yes){File.Delete(keyFile);key="";Config();box.Close();}};
   box.Controls.AddRange(new Control[]{label,input,note,save,cancel,clear});box.AcceptButton=save;box.CancelButton=cancel;
   box.ShowDialog(this);input.Clear();
  }
 }
 internal static bool ValidKey(string value){
  return value.StartsWith("sk-",StringComparison.Ordinal)&&!value.StartsWith("sk-sp-",StringComparison.Ordinal)&&
   System.Text.RegularExpressions.Regex.IsMatch(value,@"\Ask-[!-~]{12,}\z");
 }
 async Task HandleDesktop(string text){
  var m=json.Deserialize<Dictionary<string,object>>(text);string kind=(string)m["kind"];
  if(kind=="save"){Save(history,json.Serialize(m["data"]));return;}
  if(kind=="file"&&!running){
   BeginInvoke((Action)(()=>{using(var f=new OpenFileDialog(){Title="选择项目中的文件以插入路径",InitialDirectory=(string)m["folder"],Multiselect=true}){
    if(f.ShowDialog(this)==DialogResult.OK)Post(new{kind="files",files=f.FileNames});
   }}));return;
  }
  if(kind=="key"&&!running){BeginInvoke((Action)KeyDialog);return;}
  if(kind=="folder"&&!running){
   BeginInvoke((Action)(()=>{using(var f=new FolderBrowserDialog(){Description="选择允许 Qwen Code 操作的项目文件夹",SelectedPath=Directory.Exists((string)m["folder"])?(string)m["folder"]:defaultFolder}){
    if(f.ShowDialog(this)==DialogResult.OK)Post(new{kind="folder",folder=f.SelectedPath});
   }}));return;
  }
  if(kind=="stop"||kind=="answer"){if(kind=="stop")cancelled=true;WriteAgent(m);return;}
  if(kind!="send"||running)return;
  running=true;cancelled=false;
  try{
   if(key.Length==0)throw new Exception("请在右上角配置百炼普通 API Key。");
   if(!Directory.Exists((string)m["folder"]))throw new Exception("工作目录不存在，请重新选择。");
   while(busy&&!closing)await Task.Delay(200);
   DateTime when;
   if(state!="ok"||!DateTime.TryParse(last.time,out when)||DateTime.UtcNow.AddHours(8).Subtract(when).TotalMinutes>=5)await RefreshData();
   if(closing)return;
   if(cancelled){running=false;Post(new{kind="done",cancelled=true});return;}
   if(state!="ok")throw new Exception("暂时无法同步免费额度，已停止发送。"+status);
   WriteAgent(m);
  }catch(Exception ex){running=false;Post(new{kind="error",text=ex.Message});Post(new{kind="done",cancelled=false});}
 }
}
