Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
Name "CutPilot"
OutFile "dist/Cut Calc Setup 1.7.5.exe"
InstallDir "$LOCALAPPDATA\Programs\Cut Calc"
InstallDirRegKey HKCU "Software\CutCalc" "InstallDir"
RequestExecutionLevel user
!define MUI_ICON "build/icon.ico"
!define MUI_UNICON "build/icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Cut Calc.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open CutPilot now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
VIProductVersion "1.7.5.0"
VIAddVersionKey "ProductName" "CutPilot"
VIAddVersionKey "FileDescription" "CutPilot Setup"
VIAddVersionKey "FileVersion" "1.7.5"
VIAddVersionKey "ProductVersion" "1.7.5"
VIAddVersionKey "LegalCopyright" ""
Section "Install"
  SetOutPath "$INSTDIR"
  File /r "dist/win-unpacked/*.*"
  WriteUninstaller "$INSTDIR\Uninstall Cut Calc.exe"
  ; renamed to CutPilot (program files keep the old name so settings and saved data stay)
  Delete "$DESKTOP\Cut Calc.lnk"
  Delete "$SMPROGRAMS\Cut Calc.lnk"
  CreateShortCut "$DESKTOP\CutPilot.lnk" "$INSTDIR\Cut Calc.exe"
  CreateShortCut "$SMPROGRAMS\CutPilot.lnk" "$INSTDIR\Cut Calc.exe"
  WriteRegStr HKCU "Software\CutCalc" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Classes\.cutcalc" "" "CutCalc.Order"
  WriteRegStr HKCU "Software\Classes\CutCalc.Order" "" "CutPilot order"
  WriteRegStr HKCU "Software\Classes\CutCalc.Order\DefaultIcon" "" "$INSTDIR\Cut Calc.exe,0"
  WriteRegStr HKCU "Software\Classes\CutCalc.Order\shell\open\command" "" '"$INSTDIR\Cut Calc.exe" "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
  !define UK "Software\Microsoft\Windows\CurrentVersion\Uninstall\CutCalc"
  WriteRegStr HKCU "${UK}" "DisplayName" "CutPilot"
  WriteRegStr HKCU "${UK}" "DisplayVersion" "1.7.5"
  WriteRegStr HKCU "${UK}" "Publisher" "CutPilot"
  WriteRegStr HKCU "${UK}" "DisplayIcon" "$INSTDIR\Cut Calc.exe"
  WriteRegStr HKCU "${UK}" "UninstallString" '"$INSTDIR\Uninstall Cut Calc.exe"'
  WriteRegDWORD HKCU "${UK}" "NoModify" 1
  WriteRegDWORD HKCU "${UK}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  Delete "$DESKTOP\Cut Calc.lnk"
  Delete "$SMPROGRAMS\Cut Calc.lnk"
  Delete "$DESKTOP\CutPilot.lnk"
  Delete "$SMPROGRAMS\CutPilot.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CutCalc"
  DeleteRegKey HKCU "Software\CutCalc"
  DeleteRegKey HKCU "Software\Classes\.cutcalc"
  DeleteRegKey HKCU "Software\Classes\CutCalc.Order"
SectionEnd
