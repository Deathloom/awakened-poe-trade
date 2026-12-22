; Deathloom fork: Path of Building is no longer inside the install folder.
; Orbhoarder keeps it in %LOCALAPPDATA%\Orbhoarder\PathOfBuilding (downloaded on
; first run, then it updates itself). Before 22 Dec 2026 that folder was
; %LOCALAPPDATA%\Loot Goblin\PathOfBuilding; the app moves it on first start
; (main/src/app-folders.ts).

; Updating from a version that had it in resources\PathOfBuilding: move that copy
; to the new folder before the old version is removed, so only changed files
; download. Runs in .onInit after INSTDIR is read from the registry; if anything
; doesn't fit (no old copy, a copy already there) nothing happens and Orbhoarder
; downloads PoB instead.
!macro customInit
  Push $R0
  ReadEnvStr $R0 LOCALAPPDATA
  ${If} $R0 != ""
  ${AndIf} ${FileExists} "$INSTDIR\resources\PathOfBuilding\src\ImpactServer.lua"
  ${AndIfNot} ${FileExists} "$R0\Orbhoarder\PathOfBuilding\*.*"
  ${AndIfNot} ${FileExists} "$R0\Loot Goblin\PathOfBuilding\*.*"
    CreateDirectory "$R0\Orbhoarder"
    ClearErrors
    Rename "$INSTDIR\resources\PathOfBuilding" "$R0\Orbhoarder\PathOfBuilding"
    ClearErrors
  ${EndIf}
  Pop $R0
!macroend

; Real uninstall (not an update): remove Orbhoarder's PoB too, in its new or old
; folder. Settings and builds in Documents\Orbhoarder (or Loot Goblin) stay. Only touches a folder
; if it's ours (bundled.cfg in src).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Push $R0
    ReadEnvStr $R0 LOCALAPPDATA
    ${If} $R0 != ""
    ${AndIf} ${FileExists} "$R0\Orbhoarder\PathOfBuilding\src\bundled.cfg"
      RMDir /r "$R0\Orbhoarder\PathOfBuilding"
      RMDir "$R0\Orbhoarder"
    ${EndIf}
    ${If} $R0 != ""
    ${AndIf} ${FileExists} "$R0\Loot Goblin\PathOfBuilding\src\bundled.cfg"
      RMDir /r "$R0\Loot Goblin\PathOfBuilding"
      RMDir "$R0\Loot Goblin"
    ${EndIf}
    Pop $R0
  ${endIf}
!macroend
