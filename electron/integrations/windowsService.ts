import { exec } from 'node:child_process';

export type Win32Action =
  | 'vol_up'
  | 'vol_down'
  | 'mute'
  | 'media_play_pause'
  | 'media_next'
  | 'media_prev'
  | 'lock'
  | 'sleep';

export class WindowsService {
  private runPs(script: string): Promise<{ ok: boolean; output: string; error?: string }> {
    return new Promise((resolve) => {
      const encoded = Buffer.from(script, 'utf16le').toString('base64');
      exec(
        `powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`,
        { timeout: 6000 },
        (err, stdout, stderr) => {
          if (err) {
            resolve({ ok: false, output: stdout.trim(), error: stderr.trim() || err.message });
          } else {
            resolve({ ok: true, output: stdout.trim() });
          }
        }
      );
    });
  }

  private sendVirtualKey(vkCode: number, repeat = 1): Promise<{ ok: boolean; error?: string }> {
    const script = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class WinKeys {
  [DllImport("user32.dll")]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  public static void Tap(byte vk) {
    keybd_event(vk, 0, 0, UIntPtr.Zero);
    keybd_event(vk, 0, 2, UIntPtr.Zero);
  }
}
"@
for ($i = 0; $i -lt ${repeat}; $i++) {
  [WinKeys]::Tap(${vkCode})
  Start-Sleep -Milliseconds 30
}
`;
    return this.runPs(script);
  }

  public async executeAction(action: Win32Action): Promise<{ ok: boolean; error?: string }> {
    switch (action) {
      case 'vol_up':
        return this.sendVirtualKey(0xAF, 3); // VK_VOLUME_UP (+6%)
      case 'vol_down':
        return this.sendVirtualKey(0xAE, 3); // VK_VOLUME_DOWN (-6%)
      case 'mute':
        return this.sendVirtualKey(0xAD, 1); // VK_VOLUME_MUTE
      case 'media_play_pause':
        return this.sendVirtualKey(0xB3, 1); // VK_MEDIA_PLAY_PAUSE
      case 'media_next':
        return this.sendVirtualKey(0xB0, 1); // VK_MEDIA_NEXT_TRACK
      case 'media_prev':
        return this.sendVirtualKey(0xB1, 1); // VK_MEDIA_PREV_TRACK
      case 'lock':
        return this.runPs('rundll32.exe user32.dll,LockWorkStation');
      case 'sleep':
        return this.runPs('rundll32.exe powrprof.dll,SetSuspendState 0,1,0');
      default:
        return { ok: false, error: 'Ação Windows desconhecida.' };
    }
  }

  public async launchApp(appName: string): Promise<{ ok: boolean; appLabel: string; error?: string }> {
    const normalized = appName.toLowerCase().trim();
    const map: Record<string, { label: string; cmd: string }> = {
      chrome: { label: 'Google Chrome', cmd: 'Start-Process chrome' },
      browser: { label: 'Google Chrome', cmd: 'Start-Process chrome' },
      edge: { label: 'Microsoft Edge', cmd: 'Start-Process msedge' },
      spotify: { label: 'Spotify', cmd: 'Start-Process spotify:' },
      discord: {
        label: 'Discord',
        cmd: '$d = "$env:LOCALAPPDATA\\Discord\\Update.exe"; if (Test-Path $d) { Start-Process $d -ArgumentList "--processStart Discord.exe" } else { Start-Process discord: }'
      },
      explorer: { label: 'Explorador de Ficheiros', cmd: 'Start-Process explorer' },
      ficheiros: { label: 'Explorador de Ficheiros', cmd: 'Start-Process explorer' },
      calc: { label: 'Calculadora', cmd: 'Start-Process calc' },
      calculadora: { label: 'Calculadora', cmd: 'Start-Process calc' },
      terminal: { label: 'Windows Terminal', cmd: 'Start-Process wt' },
      vscode: { label: 'VS Code', cmd: 'Start-Process code' }
    };

    const entry = Object.entries(map).find(([key]) => normalized.includes(key));
    if (!entry) {
      return { ok: false, appLabel: appName, error: `Aplicação "${appName}" não mapeada.` };
    }

    const res = await this.runPs(entry[1].cmd);
    return { ok: res.ok, appLabel: entry[1].label, error: res.error };
  }

  public async listenOnce(): Promise<{ ok: boolean; text?: string; error?: string }> {
    const script = `
Add-Type -AssemblyName System.Speech
$cultures = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
if ($cultures.Count -eq 0) {
  Write-Output "ERR:NO_RECOGNIZER"
  exit 0
}
$selected = $cultures | Where-Object { $_.Culture.Name -like "pt-*" } | Select-Object -First 1
if (-not $selected) { $selected = $cultures[0] }

$rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine($selected)
$rec.SetInputToDefaultAudioDevice()

$choices = New-Object System.Speech.Recognition.Choices
$phrases = @(
  "aumentar volume da tv", "baixar volume da tv", "silenciar tv",
  "aumentar volume da coluna", "baixar volume da coluna", "silenciar coluna",
  "silenciar pc", "aumentar volume do pc", "baixar volume do pc",
  "bloquear pc", "abrir chrome", "abrir spotify", "abrir discord",
  "abrir ficheiros", "pausar musica", "tocar musica"
)
$choices.Add($phrases)
$gb = New-Object System.Speech.Recognition.GrammarBuilder
$gb.Culture = $selected.Culture
$gb.Append($choices)
$grammar = New-Object System.Speech.Recognition.Grammar($gb)
$rec.LoadGrammar($grammar)

# Também carrega ditado livre caso o idioma suporte
try {
  $dictation = New-Object System.Speech.Recognition.DictationGrammar
  $rec.LoadGrammar($dictation)
} catch {}

$result = $rec.Recognize([TimeSpan]::FromSeconds(5))
$rec.Dispose()

if ($result -and $result.Text) {
  Write-Output ("OK:" + $result.Text)
} else {
  Write-Output "ERR:TIMEOUT"
}
`;
    const res = await this.runPs(script);
    if (!res.ok) return { ok: false, error: res.error || 'Falha no motor de voz Windows.' };
    if (res.output.startsWith('OK:')) {
      return { ok: true, text: res.output.substring(3).trim() };
    }
    if (res.output.includes('NO_RECOGNIZER')) {
      return { ok: false, error: 'Nenhum pacote de voz instalado no Windows (Definições -> Hora e Idioma -> Voz).' };
    }
    return { ok: false, error: 'Não ouvi nenhum comando. Tenta falar mais perto do microfone.' };
  }
}
