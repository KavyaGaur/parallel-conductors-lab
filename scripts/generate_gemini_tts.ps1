# Generates Gemini TTS narration MP3 clips for every Explanation Mode slide
# using the official gemini-api CLI (model: gemini-3.8-flash-tts).
# Requires: gemini-api CLI + GEMINI_API_KEY configured.

$ErrorActionPreference = "Stop"
$OutDir = Join-Path $PSScriptRoot "..\public\tts"
New-Item -ItemType Directory -Force $OutDir | Out-Null

$Slides = @(
  @{ id = "01_title"; text = "Welcome to our CBSE Class 12 Physics investigatory working model: Force Between Two Parallel Current-Carrying Conductors." },
  @{ id = "02_certificate"; text = "This certificate verifies that the working model and practical report have been completed as original student work for the CBSE Class 12 Physics examination." },
  @{ id = "03_acknowledgement"; text = "We thank our Physics teacher, lab assistant, school administration, and parents for their guidance and support in assembling this apparatus." },
  @{ id = "04_index"; text = "Our walkthrough covers the aim, apparatus required, Chapter 4 theory derivation, dual circuit diagrams, procedure, observations, and precautions." },
  @{ id = "05_aim"; text = "The aim of this project is to construct a working model demonstrating the magnetic force of attraction and repulsion between two parallel current-carrying conductors." },
  @{ id = "06_apparatus_stand"; text = "First, an insulated wooden stand holds two thin aluminium foil strips, 25 to 30 centimetres long and 1 to 1.5 centimetres wide, suspended vertically with slight slack." },
  @{ id = "07_apparatus_psu"; text = "Next, the school DC Battery Eliminator supplies 2 to 12 volts through braided insulated copper wires, controlled by a momentary push-button and a DPDT direction switch." },
  @{ id = "08_theory"; text = "Wire 1 produces a magnetic field B1 equals mu-naught I1 over 2 pi r at Wire 2. That gives a force per unit length F over l equals mu-naught I1 I2 over 2 pi r." },
  @{ id = "09_circuit"; text = "In Case 1, both strips carry current in the same direction and attract. In Case 2, the top jumper reverses current in the second strip so they repel." },
  @{ id = "10_procedure_attract"; text = "When we hold the momentary push switch in parallel mode, both foil strips carry current upward and visibly bow inward due to magnetic attraction." },
  @{ id = "11_procedure_repel"; text = "Flipping the DPDT toggle reverses current in the right strip. The magnetic field reverses sense, and both foil strips visibly bow outward in repulsion." },
  @{ id = "12_precautions"; text = "Always press the momentary switch only briefly so the Battery Eliminator does not overheat or trip. Keep strips slightly slack, close together, and switch off ceiling fans." }
)

foreach ($s in $Slides) {
  $wav = Join-Path $OutDir "$($s.id).wav"
  $mp3 = Join-Path $OutDir "$($s.id).mp3"
  Write-Host "Synthesizing $($s.id)..."
  gemini-api tts $s.text -m gemini-3.8-flash-tts -v Kore --style "calm, clear Indian school science teacher" --out $wav
  ffmpeg -y -i $wav -codec:a libmp3lame -qscale:a 4 $mp3 | Out-Null
  Remove-Item $wav -Force
}

Write-Host "Done! All Gemini TTS clips saved to $OutDir"
