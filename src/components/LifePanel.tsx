import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CAREER_TITLES, CERTS, CERT_XP, HOUSING, HousingId, PARTNERS, SALARY_CAPS, VEHICLES, VehicleId } from '../engine/constants';
import { fixedCosts, incomeLine } from '../engine/day';
import * as life from '../engine/life';
import { GameState, attraction, commuteOneWay, fmtHours, fmtMoney, inflation, netWorth } from '../engine/state';
import { eligible } from '../engine/actions';
import { C, F, pxText } from '../theme';
import { Icon } from './Icon';

type Act = (fn: (d: GameState) => void) => void;
const TABS = ['Logement', 'Transport', 'Argent', 'Carrière', 'Amour', 'Journal'] as const;
type T = (typeof TABS)[number];

function Row({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
      <Text style={{ fontFamily: F.uiLight, color: C.muted, fontSize: 14, flex: 1 }}>{k}</Text>
      <Text style={{ fontFamily: F.uiBold, color: color ?? C.text, fontSize: 14 }}>{v}</Text>
    </View>
  );
}

function Option({ title, sub, meta, active, cta, onPress, icon, disabled }: { title: string; sub: string; meta: string; active?: boolean; cta?: string; onPress?: () => void; icon: string; disabled?: boolean }) {
  return (
    <View style={{ backgroundColor: C.panel2, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: active ? C.amber : C.line, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={icon} color={active ? C.amber : C.text} size={20} />
        <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 15, flex: 1 }}>{title}</Text>
        {active && <Text style={{ fontFamily: F.pixel, fontSize: 7, color: C.amber }}>ACTUEL</Text>}
      </View>
      <Text style={{ fontFamily: F.uiLight, color: C.muted, fontSize: 13, marginTop: 6, lineHeight: 18 }}>{sub}</Text>
      <Text style={{ fontFamily: F.ui, color: C.text, fontSize: 12, marginTop: 6 }}>{meta}</Text>
      {cta && onPress && (
        <Pressable
          onPress={onPress}
          disabled={disabled}
          style={({ pressed }) => ({ marginTop: 10, alignSelf: 'flex-start', backgroundColor: pressed ? C.line : C.panel, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, opacity: disabled ? 0.4 : 1, borderWidth: 1, borderColor: C.line })}
        >
          <Text style={{ fontFamily: F.uiBold, color: C.amber, fontSize: 13 }}>{cta}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Btn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, backgroundColor: pressed ? C.line : C.panel2, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: C.line })}>
      <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

const H = ({ children }: { children: string | (string | number)[] }) => (
  <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted, marginTop: 18, marginBottom: 10, letterSpacing: 1 }}>{pxText([children].flat().join(''))}</Text>
);

export function LifePanel({ s, act, onClose }: { s: GameState; act: Act; onClose: () => void }) {
  const [tab, setTab] = useState<T>('Logement');
  const inc = incomeLine(s);
  const fixed = fixedCosts(s);
  const fixedTotal = fixed.reduce((a, l) => a + l.amount, 0);

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 12, color: C.text, flex: 1 }}>MA VIE</Text>
        <Pressable onPress={onClose} hitSlop={12} style={{ padding: 6 }}>
          <Icon name="close" color={C.text} size={22} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
        {TABS.map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: tab === t ? C.text : C.panel, borderWidth: 1, borderColor: tab === t ? C.text : C.line }}>
            <Text style={{ fontFamily: F.uiBold, fontSize: 13, color: tab === t ? C.bg : C.muted }}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        {tab === 'Logement' && (
          <>
            <Text style={{ fontFamily: F.uiLight, color: C.muted, fontSize: 13, lineHeight: 19 }}>
              Se rapprocher coûte cher, mais chaque heure de trajet gagnée peut être réinvestie dans le sport, les cours ou l’amour. Trajet actuel : {fmtHours(commuteOneWay(s) * 2)} par jour.
            </Text>
            <H>LOGEMENTS</H>
            {(Object.keys(HOUSING) as HousingId[]).map((id) => {
              const h = HOUSING[id];
              const active = s.housing === id;
              return (
                <Option
                  key={id}
                  icon="home"
                  title={h.label}
                  sub={h.desc}
                  meta={`${fmtMoney(h.rent * inflation(s))}/mois · ${h.commuteMin} min de trajet (aller) · Social +${h.social}`}
                  active={active}
                  cta={active ? undefined : `Déménager (${fmtMoney(life.moveCost(s, id))})`}
                  onPress={() => act((d) => life.moveHousing(d, id))}
                />
              );
            })}
            <H>ACHAT</H>
            {s.owner ? (
              <View style={{ backgroundColor: C.panel2, borderRadius: 16, padding: 14 }}>
                <Row k="Valeur du bien" v={fmtMoney(s.propertyValue)} />
                <Row k="Capital restant dû" v={fmtMoney(s.mortgageLeft)} />
                <Row k="Mensualité" v={fmtMoney(s.mortgageMonthly)} />
                <View style={{ flexDirection: 'row', marginTop: 8 }}>
                  <Btn label="Revendre le bien" onPress={() => act((d) => life.moveHousing(d, d.housing))} />
                </View>
              </View>
            ) : (
              (() => {
                const t = life.propertyTerms(s);
                return (
                  <Option
                    icon="key"
                    title={`Acheter : ${HOUSING[s.housing].label}`}
                    sub="Fini le loyer : chaque mensualité construit ton patrimoine. Il faut un apport et une banque convaincue."
                    meta={`Prix ${fmtMoney(t.price)} · Apport ${fmtMoney(t.down)} · ${fmtMoney(t.monthly)}/mois sur 20 ans · Endettement ${Math.round(t.debtRatio * 100)} %`}
                    cta="Signer chez le notaire"
                    onPress={() => act((d) => life.buyProperty(d))}
                  />
                );
              })()
            )}
          </>
        )}

        {tab === 'Transport' && (
          <>
            <Text style={{ fontFamily: F.uiLight, color: C.muted, fontSize: 13, lineHeight: 19 }}>La guerre contre le temps. Ton ancien véhicule est revendu automatiquement.</Text>
            <H>MOBILITÉ</H>
            {(Object.keys(VEHICLES) as VehicleId[]).map((id) => {
              const v = VEHICLES[id];
              const active = s.vehicle === id;
              const net = v.price - VEHICLES[s.vehicle].price * VEHICLES[s.vehicle].resale;
              return (
                <Option
                  key={id}
                  icon={id === 'metro' ? 'train' : id === 'velo' ? 'bike' : id === 'scooter' ? 'scooter' : 'car'}
                  title={v.label}
                  sub={v.desc}
                  meta={`${v.price ? fmtMoney(v.price) + ' · ' : ''}${fmtMoney(v.monthly)}/mois · Social +${v.social}`}
                  active={active}
                  cta={active ? undefined : net > 0 ? `Passer à ça (${fmtMoney(net)})` : 'Passer à ça'}
                  onPress={() => act((d) => life.buyVehicle(d, id))}
                />
              );
            })}
          </>
        )}

        {tab === 'Argent' && (
          <>
            <H>BUDGET MENSUEL (HORS CHOIX DU JOUR)</H>
            <View style={{ backgroundColor: C.panel2, borderRadius: 16, padding: 14 }}>
              {inc && <Row k={inc.label} v={fmtMoney(inc.amount, true)} color={C.green} />}
              {fixed.map((l) => (
                <Row key={l.label} k={l.label} v={fmtMoney(l.amount, true)} />
              ))}
              <View style={{ height: 1, backgroundColor: C.line, marginVertical: 6 }} />
              <Row k="Reste pour vivre" v={fmtMoney((inc?.amount ?? 0) + fixedTotal, true)} color={(inc?.amount ?? 0) + fixedTotal > 0 ? C.green : C.red} />
            </View>
            <H>PATRIMOINE</H>
            <View style={{ backgroundColor: C.panel2, borderRadius: 16, padding: 14 }}>
              <Row k="Compte courant" v={fmtMoney(s.money)} color={s.money < 0 ? C.red : C.text} />
              <Row k="ETF Monde" v={fmtMoney(s.etf)} />
              {s.owner && <Row k="Immobilier net" v={fmtMoney(s.propertyValue - s.mortgageLeft)} />}
              <Row k="Patrimoine net" v={fmtMoney(netWorth(s))} color={C.amber} />
            </View>
            <H>INVESTIR (≈ +6 %/an, volatil)</H>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="+500 €" onPress={() => act((d) => life.invest(d, 500))} />
              <Btn label="+2 000 €" onPress={() => act((d) => life.invest(d, 2000))} />
              <Btn label="Tout sauf 1 500" onPress={() => act((d) => life.invest(d, d.money - 1500))} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Btn label="Retirer 1 000 €" onPress={() => act((d) => life.withdraw(d, 1000))} />
              <Btn label="Tout retirer" onPress={() => act((d) => life.withdraw(d, d.etf))} />
            </View>
          </>
        )}

        {tab === 'Carrière' && (
          <>
            <H>STATUT</H>
            <View style={{ backgroundColor: C.panel2, borderRadius: 16, padding: 14 }}>
              <Row k="Poste" v={s.entrepreneur ? 'Fondateur' : s.employed ? CAREER_TITLES[s.careerLevel] : 'Sans emploi'} />
              {s.employed && <Row k="Salaire net" v={fmtMoney(s.salary)} />}
              {s.employed && <Row k="Plafond du poste" v={fmtMoney(SALARY_CAPS[s.careerLevel])} />}
              {s.entrepreneur && <Row k="Chiffre d’affaires mensuel" v={fmtMoney(s.bizRevenue)} />}
              <Row k="Expérience" v={`${Math.floor(s.careerXp)}`} />
              <Row k="Performance de l’année" v={s.perfCount ? `${Math.round((s.perfSum / s.perfCount) * 100)} %` : '—'} />
              <Row k="Projet perso" v={`${Math.round(s.sideProject)} %`} />
            </View>
            <H>FORMATION</H>
            {s.cert ? (
              <Option icon="grad" title={CERTS[s.cert.level].name} sub="Cours du soir : 1h30 par séance. Rate-les et tu paies pour rien." meta={`${s.cert.progress}/${CERTS[s.cert.level].sessions} séances · ${fmtMoney(CERTS[s.cert.level].fee)}/mois`} active />
            ) : s.certsDone < CERTS.length ? (
              <Option
                icon="grad"
                title={CERTS[s.certsDone].name}
                sub={`Débloque ${CAREER_TITLES[Math.min(5, s.careerLevel + 1)]} (+${Math.round((CERTS[s.certsDone].raise - 1) * 100)} %). Inscription depuis l’onglet Carrière du jour.`}
                meta={`Expérience requise : ${CERT_XP[s.certsDone]} · ${CERTS[s.certsDone].sessions} séances · ${fmtMoney(CERTS[s.certsDone].fee)}/mois`}
              />
            ) : (
              <Text style={{ fontFamily: F.ui, color: C.muted }}>Toutes les formations sont validées.</Text>
            )}
            <H>GRANDS VIRAGES</H>
            {!s.entrepreneur && (
              <Option
                icon="rocket"
                title="Lancer ma boîte"
                sub="Démissionne et vis de ton projet. Revenus variables, potentiel illimité, risque de faillite."
                meta={`Projet perso : ${Math.round(s.sideProject)} / 100`}
                cta="Se lancer"
                disabled={s.sideProject < 100}
                onPress={() => act((d) => life.launchBusiness(d))}
              />
            )}
            {s.entrepreneur && <Option icon="door" title="Fermer ma boîte" sub="Retour au salariat. Il faudra chercher un job." meta="" cta="Fermer" onPress={() => act((d) => life.closeBusiness(d))} />}
            {s.employed && !s.entrepreneur && <Option icon="door" title="Démissionner" sub="Sans allocations chômage. Pour les audacieux." meta="" cta="Poser sa démission" onPress={() => act((d) => life.quitJob(d))} />}
          </>
        )}

        {tab === 'Amour' && (
          <>
            <H>TON ATTIRANCE : {Math.round(attraction(s))}/100</H>
            <Text style={{ fontFamily: F.uiLight, color: C.muted, fontSize: 13, lineHeight: 19 }}>
              Physique (35 %), statut pro (25 %), crédit social — style, logement, véhicule, réseau (25 %) — et charisme (15 %). Une nuit courte ou un stress élevé te rendent moins attirant.
            </Text>
            {s.partner && (
              <>
                <H>EN COUPLE</H>
                <Option
                  icon="heart"
                  title={`${s.partner.name} — ${PARTNERS[s.partner.arch].title}`}
                  sub={PARTNERS[s.partner.arch].desc}
                  meta={`${PARTNERS[s.partner.arch].perks}\nRelation ${Math.round(s.partner.relation)}/100 · ensemble depuis ${s.partner.months} mois${s.eventSeen.cohabiting ? ' · vous vivez ensemble' : ''}`}
                  active
                  cta="Rompre"
                  onPress={() => act((d) => life.breakUp(d))}
                />
              </>
            )}
            <H>PROFILS</H>
            {Object.values(PARTNERS).map((p) => {
              const ok = eligible(s).includes(p.arch);
              const req = p.arch === 'carrieriste' ? 'Statut pro ≥ 40 et attirance ≥ 48' : p.arch === 'sportive' ? 'Physique ≥ 55' : 'Crédit social ≥ 38';
              return <Option key={p.arch} icon="heart" title={p.title} sub={p.desc} meta={`${p.perks}\n${ok ? '✓ Accessible' : '✗ ' + req}`} />;
            })}
          </>
        )}

        {tab === 'Journal' && (
          <>
            <H>STATISTIQUES</H>
            <View style={{ backgroundColor: C.panel2, borderRadius: 16, padding: 14 }}>
              <Row k="Repas sains / fast-food" v={`${s.stats.healthy} / ${s.stats.fastFood}`} />
              <Row k="Séances de sport" v={`${s.stats.sport}`} />
              <Row k="Nuits courtes" v={`${s.stats.shortNights}`} />
              <Row k="Burn-outs" v={`${s.stats.burnouts}`} color={s.stats.burnouts ? C.red : undefined} />
              <Row k="Mois à découvert" v={`${s.stats.overdraftDays}`} />
              <Row k="Mois en couple" v={`${s.stats.partnerMonths}`} />
              <Row k="Espérance de vie" v={s.revealedLife ? `~${s.revealedLife} ans (dernier bilan)` : 'Inconnue'} />
            </View>
            {s.achievements.length > 0 && (
              <>
                <H>ACCOMPLISSEMENTS</H>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {s.achievements.map((a) => (
                    <View key={a} style={{ borderWidth: 1, borderColor: C.amber, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Text style={{ fontFamily: F.ui, color: C.amber, fontSize: 12 }}>★ {a}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            <H>JOURNAL</H>
            {s.log.map((l, i) => (
              <Text key={i} style={{ fontFamily: F.uiLight, color: i === 0 ? C.text : C.muted, fontSize: 13, lineHeight: 19, marginBottom: 6 }}>
                {l}
              </Text>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}
