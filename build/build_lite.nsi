Unicode True
SetCompressor /SOLID lzma

!define APP_NAME "Milk Day Book Lite"
!define APP_VERSION "1.1.2"
!define APP_PUBLISHER "Imagiyy"
!define APP_COPYRIGHT "Copyright © 2026 Imagiyy"

Name "${APP_NAME}"
OutFile "../release-desktop/Milk.Day.Book.Lite.1.1.2.exe"
Icon "icon.ico"
SilentInstall silent
RequestExecutionLevel user

VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName" "${APP_NAME}"
VIAddVersionKey "CompanyName" "${APP_PUBLISHER}"
VIAddVersionKey "LegalCopyright" "${APP_COPYRIGHT}"
VIAddVersionKey "FileDescription" "Milk Producers Cooperative Society Day Book (Ultra-Lightweight Standalone)"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"

Section
  ; Extract app files to %LOCALAPPDATA%\MilkDayBook\app
  SetOutPath "$LOCALAPPDATA\MilkDayBook\app"
  File /r "../dist/*.*"

  ; Extract app icon for shortcuts
  SetOutPath "$LOCALAPPDATA\MilkDayBook"
  File "icon.ico"

  ; Ensure data directory exists
  CreateDirectory "$LOCALAPPDATA\MilkDayBook\data"

  ; Find Edge or Chrome or fallback
  StrCpy $0 ""

  ; 1. Check Edge 64-bit / 32-bit Program Files
  IfFileExists "$PROGRAMFILES\Microsoft\Edge\Application\msedge.exe" 0 +3
    StrCpy $0 "$PROGRAMFILES\Microsoft\Edge\Application\msedge.exe"
    Goto LaunchApp

  IfFileExists "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe" 0 +3
    StrCpy $0 "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
    Goto LaunchApp

  IfFileExists "$LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe" 0 +3
    StrCpy $0 "$LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
    Goto LaunchApp

  ; 2. Check Chrome Program Files
  IfFileExists "$PROGRAMFILES\Google\Chrome\Application\chrome.exe" 0 +3
    StrCpy $0 "$PROGRAMFILES\Google\Chrome\Application\chrome.exe"
    Goto LaunchApp

  IfFileExists "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe" 0 +3
    StrCpy $0 "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
    Goto LaunchApp

  IfFileExists "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe" 0 +3
    StrCpy $0 "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
    Goto LaunchApp

  ; 3. Fallback to registry App Paths
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe" ""
  StrCmp $0 "" CheckRegChrome 0
  IfFileExists "$0" LaunchApp CheckRegChrome

CheckRegChrome:
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" ""
  StrCmp $0 "" FallbackDefault 0
  IfFileExists "$0" LaunchApp FallbackDefault

FallbackDefault:
  ; 4. Ultimate fallback: open in default browser
  ExecShell "open" "$LOCALAPPDATA\MilkDayBook\app\index.html"
  Quit

LaunchApp:
  ; Create Desktop Shortcut if not present
  IfFileExists "$DESKTOP\Milk Day Book.lnk" +2 0
    CreateShortCut "$DESKTOP\Milk Day Book.lnk" "$0" '--app="file:///$LOCALAPPDATA\MilkDayBook\app\index.html" --user-data-dir="$LOCALAPPDATA\MilkDayBook\data" --window-size=1280,860' "$LOCALAPPDATA\MilkDayBook\icon.ico" 0

  ; Launch in standalone app window mode with isolated profile
  Exec '"$0" --app="file:///$LOCALAPPDATA\MilkDayBook\app\index.html" --user-data-dir="$LOCALAPPDATA\MilkDayBook\data" --window-size=1280,860 --app-id=MilkDayBook --allow-file-access-from-files'
  Quit
SectionEnd
