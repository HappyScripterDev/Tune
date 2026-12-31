; Tune registers tune:// links itself at every start, so an update brings them back
!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\tune"
!macroend
