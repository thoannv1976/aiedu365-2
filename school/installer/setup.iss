; Bộ cài Chatbot AIEDU365 cho trường – Inno Setup 6
; Dựng: powershell -File installer\build.ps1   (chuẩn bị thư mục build\stage rồi gọi ISCC)

#define AppName "Chatbot AIEDU365 cho Trường"
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
#define AppPublisher "Công ty TNHH Phát triển Thương mại điện tử Việt (AIEDU365)"
#define Stage "..\build\stage"

[Setup]
AppId={{6E2B8E54-3C1A-4C7E-9A5D-AE365C4A7B21}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL=https://aiedu365.com
AppSupportURL=https://aiedu365.com
DefaultDirName={autopf}\AIEDU365 Chatbot
DefaultGroupName=Chatbot AIEDU365
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir=..\dist
OutputBaseFilename=AIEDU365-Chatbot-Setup-{#AppVersion}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
SetupIconFile=aiedu365.ico
WizardSmallImageFile=wizard-small.bmp
UninstallDisplayIcon={app}\aiedu365.ico
UninstallDisplayName={#AppName}
InfoBeforeFile=info-vi.txt
CloseApplications=no
VersionInfoVersion={#AppVersion}
VersionInfoCompany=AIEDU365
VersionInfoDescription={#AppName}

[Messages]
SetupAppTitle=Cài đặt
SetupWindowTitle=Cài đặt %1
ButtonBack=< &Quay lại
ButtonNext=&Tiếp theo >
ButtonInstall=&Cài đặt
ButtonOK=Đồng ý
ButtonCancel=Hủy
ButtonYes=&Có
ButtonNo=&Không
ButtonFinish=&Hoàn tất
ButtonBrowse=&Chọn...
ExitSetupTitle=Thoát cài đặt
ExitSetupMessage=Cài đặt chưa xong. Nếu thoát bây giờ, chương trình sẽ không được cài.%n%nThoát cài đặt?
WelcomeLabel1=Chào mừng đến với trình cài đặt [name]
WelcomeLabel2=Trình cài đặt sẽ cài [name/ver] lên máy tính này.%n%nNên đóng các chương trình khác trước khi tiếp tục.
WizardInfoBefore=Thông tin
InfoBeforeLabel=Vui lòng đọc thông tin dưới đây trước khi tiếp tục.
InfoBeforeClickLabel=Bấm Tiếp theo khi sẵn sàng.
WizardSelectDir=Chọn thư mục cài đặt
SelectDirDesc=Cài [name] vào đâu?
SelectDirLabel3=Chương trình sẽ được cài vào thư mục dưới đây.
SelectDirBrowseLabel=Bấm Tiếp theo để tiếp tục, hoặc Chọn... để đổi thư mục.
DiskSpaceMBLabel=Cần ít nhất [mb] MB dung lượng trống.
WizardSelectTasks=Chọn tùy chọn
SelectTasksDesc=Chọn các việc cần làm thêm
SelectTasksLabel2=Chọn các việc trình cài đặt cần làm thêm khi cài [name], rồi bấm Tiếp theo.
WizardReady=Sẵn sàng cài đặt
ReadyLabel1=Đã sẵn sàng cài [name] lên máy tính này.
ReadyLabel2a=Bấm Cài đặt để bắt đầu, hoặc Quay lại để xem lại các lựa chọn.
ReadyLabel2b=Bấm Cài đặt để bắt đầu.
ReadyMemoDir=Thư mục cài đặt:
ReadyMemoTasks=Tùy chọn:
WizardPreparing=Đang chuẩn bị
PreparingDesc=Đang chuẩn bị cài [name].
WizardInstalling=Đang cài đặt
InstallingLabel=Vui lòng chờ trong khi cài [name].
StatusExtractFiles=Đang chép tệp...
StatusRunProgram=Đang hoàn tất cài đặt...
StatusUninstalling=Đang gỡ %1...
FinishedHeadingLabel=Hoàn tất cài đặt [name]
FinishedLabelNoIcons=Đã cài xong [name].
FinishedLabel=Đã cài xong [name]. Mở chatbot từ menu Start → Chatbot AIEDU365.
ClickFinish=Bấm Hoàn tất để thoát.
UninstallAppTitle=Gỡ cài đặt
UninstallAppFullTitle=Gỡ cài đặt %1
ConfirmUninstall=Gỡ hoàn toàn %1?
UninstallStatusLabel=Vui lòng chờ trong khi gỡ %1.
UninstalledAll=Đã gỡ %1.
DirExistsTitle=Thư mục đã có
DirExists=Thư mục:%n%n%1%n%nđã có. Vẫn cài vào thư mục này?
ApplicationsFound2=Một số chương trình đang dùng tệp cần cập nhật.

[Tasks]
Name: "firewall"; Description: "Cho phép máy khác trong mạng nội bộ mở chatbot (mở cổng trên tường lửa Windows)"; GroupDescription: "Mạng:"
Name: "desktopicon"; Description: "Tạo lối tắt trên màn hình nền"; GroupDescription: "Lối tắt:"

[Files]
Source: "{#Stage}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "aiedu365.ico"; DestDir: "{app}"; Flags: ignoreversion

[INI]
Filename: "{app}\Mo chatbot.url"; Section: "InternetShortcut"; Key: "URL"; String: "http://localhost:{code:GetPort}/"
Filename: "{app}\Mo chatbot.url"; Section: "InternetShortcut"; Key: "IconFile"; String: "{app}\aiedu365.ico"
Filename: "{app}\Mo chatbot.url"; Section: "InternetShortcut"; Key: "IconIndex"; String: "0"
Filename: "{app}\Quan tri chatbot.url"; Section: "InternetShortcut"; Key: "URL"; String: "http://localhost:{code:GetPort}/admin/"
Filename: "{app}\Quan tri chatbot.url"; Section: "InternetShortcut"; Key: "IconFile"; String: "{app}\aiedu365.ico"
Filename: "{app}\Quan tri chatbot.url"; Section: "InternetShortcut"; Key: "IconIndex"; String: "0"

[Icons]
Name: "{group}\Mở chatbot"; Filename: "{app}\Mo chatbot.url"; IconFilename: "{app}\aiedu365.ico"
Name: "{group}\Trang quản trị chatbot"; Filename: "{app}\Quan tri chatbot.url"; IconFilename: "{app}\aiedu365.ico"
Name: "{group}\Hướng dẫn cài đặt và sử dụng"; Filename: "{app}\docs\Huong-dan-cai-dat-Chatbot-AIEDU365.pdf"; Check: HasGuide
Name: "{group}\Công cụ\Khởi động lại chatbot"; Filename: "{app}\tools\restart.cmd"; IconFilename: "{app}\aiedu365.ico"
Name: "{group}\Công cụ\Xem trạng thái chatbot"; Filename: "{app}\tools\status.cmd"; IconFilename: "{app}\aiedu365.ico"
Name: "{group}\Công cụ\Đặt lại mật khẩu quản trị"; Filename: "{app}\tools\reset-password.cmd"; IconFilename: "{app}\aiedu365.ico"
Name: "{group}\Công cụ\Xem nhật ký"; Filename: "{app}\tools\open-log.cmd"
Name: "{group}\Gỡ cài đặt chatbot"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Quản trị chatbot AIEDU365"; Filename: "{app}\Quan tri chatbot.url"; IconFilename: "{app}\aiedu365.ico"; Tasks: desktopicon

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\tools\service.ps1"" install -AppDir ""{app}"" -Port {code:GetPort} {code:FirewallArg}"; Flags: runhidden waituntilterminated; StatusMsg: "Đang cài tác vụ chạy nền và khởi động chatbot..."
Filename: "http://localhost:{code:GetPort}/admin/"; Description: "Mở trang quản trị để cài đặt lần đầu"; Flags: postinstall shellexec nowait skipifsilent

[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\tools\service.ps1"" uninstall -AppDir ""{app}"""; Flags: runhidden waituntilterminated; RunOnceId: "RemoveTask"

[UninstallDelete]
Type: files; Name: "{app}\Mo chatbot.url"
Type: files; Name: "{app}\Quan tri chatbot.url"
Type: files; Name: "{app}\port.txt"

[Code]
var
  PortPage: TInputQueryWizardPage;

function GetPort(Param: String): String;
begin
  if PortPage <> nil then
    Result := Trim(PortPage.Values[0])
  else
    Result := '8787';
  if Result = '' then Result := '8787';
end;

function FirewallArg(Param: String): String;
begin
  if WizardIsTaskSelected('firewall') then Result := '-Firewall' else Result := '';
end;

function HasGuide: Boolean;
begin
  Result := FileExists(ExpandConstant('{app}\docs\Huong-dan-cai-dat-Chatbot-AIEDU365.pdf'));
end;

procedure InitializeWizard;
begin
  PortPage := CreateInputQueryPage(wpSelectDir,
    'Cổng truy cập',
    'Chatbot chạy như một trang web trên máy này',
    'Người dùng mở chatbot tại http://<địa chỉ máy này>:<cổng>/ . Giữ cổng 8787 nếu không có phần mềm nào khác đang dùng cổng này.');
  PortPage.Add('Cổng (1024 – 65535):', False);
  PortPage.Values[0] := GetPreviousData('Port', '8787');
end;

procedure RegisterPreviousData(PreviousDataKey: Integer);
begin
  SetPreviousData(PreviousDataKey, 'Port', GetPort(''));
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  P: Integer;
begin
  Result := True;
  if (PortPage <> nil) and (CurPageID = PortPage.ID) then
  begin
    P := StrToIntDef(Trim(PortPage.Values[0]), 0);
    if (P < 1024) or (P > 65535) then
    begin
      MsgBox('Cổng phải là số từ 1024 đến 65535.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

// Cập nhật phiên bản: dừng chatbot đang chạy trước khi chép tệp mới
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  RC: Integer;
  Script: String;
begin
  Result := '';
  Script := ExpandConstant('{app}\tools\service.ps1');
  if FileExists(Script) then
    Exec('powershell.exe', '-NoProfile -ExecutionPolicy Bypass -File "' + Script + '" stop -AppDir "' + ExpandConstant('{app}') + '"', '', SW_HIDE, ewWaitUntilTerminated, RC);
end;

// Gỡ cài đặt: hỏi có xóa dữ liệu (tài liệu, hội thoại, cài đặt) không
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  DataDir: String;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    DataDir := ExpandConstant('{commonappdata}\AIEDU365Chatbot');
    if DirExists(DataDir) then
      // Gỡ im lặng (/VERYSILENT /SUPPRESSMSGBOXES): mặc định GIỮ dữ liệu
      if SuppressibleMsgBox('Xóa luôn dữ liệu của chatbot (tài liệu đã tải lên, hội thoại, tài khoản, cài đặt) tại:' + #13#10 + DataDir + #13#10#13#10 +
                'Chọn Không để giữ lại (cài lại sau sẽ dùng tiếp dữ liệu cũ).', mbConfirmation, MB_YESNO or MB_DEFBUTTON2, IDNO) = IDYES then
        DelTree(DataDir, True, True, True);
  end;
end;
