#!/bin/bash
# Descarrega de Microsoft Rocketbox (MIT, una versió fixa) el que fa servir models/bruna.py: l'esquelet de
# referència (el model Female_Adult_04, només per a l'esquelet, les mides i els pesos) i les animacions (també els
# gestos de les accions: ajupir-se, treballar a mitja alçada o a la taula, agafar papers, estirar i empènyer una porta, picar; 1390, models/iri_real/a6.py).
# Van a models/cache/ (fora de git). Es pot tornar a fer: el que ja hi és no es torna a baixar.
set -e
cd "$(dirname "$0")"
R=https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets
mkdir -p cache/anim
baixa() { [ -s "$2" ] && return; echo "baixa $2"; curl -sfL -o "$2" "$1" || { echo "no s'ha pogut baixar $1"; exit 1; }; }
baixa "$R/Avatars/Adults/Female_Adult_04/Export/Female_Adult_04.fbx" cache/esquelet.fbx
for n in f_idle_neutral_01 f_idle_neutral_02 f_idle_neutral_03 f_idle_neutral_04 f_idle_neutral_05 f_idle_look_around_02 f_idle_breathe_01 f_idle_dust_01 f_crouch_in f_work_mid f_work_table f_documents_take f_try_door_outwards f_try_door_inwards f_knock_door f_gestic_talk_neutral_01 f_gestic_listen_neutral_01; do baixa "$R/Animations/all_animations_max_motextr_static/$n.max.fbx" cache/anim/$n.fbx; done
for n in f_walk_neutral_01 f_walk_neutral f_walk_fast_01 f_walk_self-assured f_run_neutral f_run_fast_01; do baixa "$R/Animations/all_animations_max_motextr_xy/$n.max.fbx" cache/anim/$n.fbx; done
# la dona dels nivells (models/dona.py): el cos d'una i el cap de l'altra
mkdir -p cache/dona; for a in Professions/Medical_Female_02:f153:body Professions/Business_Female_01:f014:head Professions/Business_Female_01:f014:opacity; do IFS=: read -r on c t <<< "$a"; n=${on#*/}; p=${c}_; [ $t = body ] && p=
  baixa "$R/Avatars/$on/Export/$n.fbx" "cache/dona/$n.fbx"; baixa "$R/Avatars/$on/Textures/${c}_${t}_color.tga" "cache/dona/${p}${t}.tga"; [ $t = opacity ] || baixa "$R/Avatars/$on/Textures/${c}_${t}_normal.tga" "cache/dona/${p}${t}_n.tga"; done
# els dos homes dels comptadors (models/silueta.py -- --homes)
mkdir -p cache/home; for n in Male_Adult_04 Male_Adult_08; do baixa "$R/Avatars/Adults/$n/Export/$n.fbx" cache/home/$n.fbx; done
# la ronda de la Kessel (models/ronda.py): les textures del cos de l'esquelet i els moviments d'home
mkdir -p cache/ronda; baixa "$R/Avatars/Adults/Female_Adult_04/Textures/f004_body_color.tga" cache/ronda/body.tga; baixa "$R/Avatars/Adults/Female_Adult_04/Textures/f004_body_normal.tga" cache/ronda/body_n.tga
baixa "$R/Animations/all_animations_max_motextr_xy/m_walk_neutral_01.max.fbx" cache/anim/m_walk_neutral_01.fbx; baixa "$R/Animations/all_animations_max_motextr_static/m_idle_neutral_02.max.fbx" cache/anim/m_idle_neutral_02.fbx
# el veí del barri (models/vei.py), un home gran amb granota de feina
mkdir -p cache/vei; baixa "$R/Avatars/Professions/Gardener_Male_01/Export/Gardener_Male_01.fbx" cache/vei/Gardener_Male_01.fbx; for t in body_color body_normal head_color head_normal opacity_color; do baixa "$R/Avatars/Professions/Gardener_Male_01/Textures/m106_$t.tga" cache/vei/$t.tga; done
for n in m_walk_neutral_02; do baixa "$R/Animations/all_animations_max_motextr_xy/$n.max.fbx" cache/anim/$n.fbx; done; for n in m_idle_neutral_03 m_idle_look_around_01; do baixa "$R/Animations/all_animations_max_motextr_static/$n.max.fbx" cache/anim/$n.fbx; done
baixa https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/0943055db6ec570bcef9f2c8b41c9e5467c808f9/LICENSE.md cache/LLICENCIA-rocketbox.md
echo fet
