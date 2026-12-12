'use client';

import { Button } from '@la-sirene/ui/button';
import { Input } from '@la-sirene/ui/input';
import { Switch } from '@la-sirene/ui/switch';
import { GOVERNORATES } from '@la-sirene/format/governorates';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { priceInput, priceValue } from '../lib/money';
import { settingsApi, type Settings } from '../lib/settings';
import { universesApi, type Universe } from '../lib/universes';
import { Alert } from './alert';
import { AutoTextarea } from './auto-textarea';
import { CONTROL, Field, type Errors } from './field';

/** Une section du formulaire : un titre et ses champs. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-ui border border-line bg-white p-4">
      <h2 className="text-heading font-semibold text-brand-navy">{title}</h2>
      {children}
    </section>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <span className="min-w-0">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

export function SettingsForm() {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [form, setForm] = useState<Settings | null>(null);
  const [universes, setUniverses] = useState<Universe[]>([]);
  // Les montants se saisissent avec une virgule : on garde le texte tel quel.
  const [fees, setFees] = useState({
    defaultFee: '',
    freeAbove: '',
    maxOrderAmount: '',
  });
  const [perGovernorate, setPerGovernorate] = useState<Record<string, string>>(
    {},
  );

  function load(settings: Settings) {
    setSaved(settings);
    setForm(settings);
    setFees({
      defaultFee: priceInput(settings.defaultFee),
      freeAbove: priceInput(settings.freeAbove),
      maxOrderAmount: priceInput(settings.maxOrderAmount),
    });
    setPerGovernorate(
      Object.fromEntries(
        Object.entries(settings.feePerGovernorate).map(([name, fee]) => [
          name,
          priceInput(fee),
        ]),
      ),
    );
  }

  useEffect(() => {
    universesApi.list().then(setUniverses, () => undefined);
    settingsApi
      .get()
      .then(load, (cause) =>
        setLoadError(
          cause instanceof ApiError && cause.kind === 'forbidden'
            ? 'Cette page est réservée aux administrateurs.'
            : errorMessage(cause),
        ),
      );
  }, []);

  if (loadError) {
    return <Alert>{loadError}</Alert>;
  }
  if (!form || !saved) {
    return <p role="status">Chargement…</p>;
  }

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setDone(false);
    setForm({ ...form, [key]: value });
  };
  const text = (key: keyof Settings) => (form[key] as string | null) ?? '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !saved) return;
    setPending(true);
    setError(null);
    setErrors({});
    setDone(false);
    const governorates = Object.fromEntries(
      Object.entries(perGovernorate).flatMap(([name, value]) => {
        const fee = priceValue(value);
        return fee === null ? [] : [[name, fee]];
      }),
    );
    try {
      const result = await settingsApi.save({
        ...form,
        defaultFee: priceValue(fees.defaultFee),
        freeAbove: priceValue(fees.freeAbove),
        maxOrderAmount: priceValue(fees.maxOrderAmount),
        feePerGovernorate: Object.keys(governorates).length
          ? governorates
          : null,
        updatedAt: saved.updatedAt,
      });
      load(result);
      setDone(true);
    } catch (cause) {
      if (cause instanceof ApiError && cause.kind === 'invalid') {
        setErrors(cause.errors ?? {});
        setError(cause.message);
      } else if (cause instanceof ApiError && cause.code === 'STALE') {
        setError(cause.message);
      } else {
        setError(errorMessage(cause));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <Section title="La boutique">
        <Field name="name" label="Nom de la boutique" errors={errors}>
          {(props) => (
            <Input
              {...props}
              value={form.name}
              maxLength={80}
              onChange={(event) => set('name', event.target.value)}
            />
          )}
        </Field>
        <Field
          name="phone"
          label="Téléphone"
          errors={errors}
          hint="Numéro tunisien : +216 et 8 chiffres. Affiché sur la boutique."
        >
          {(props) => (
            <Input
              {...props}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={text('phone')}
              onChange={(event) => set('phone', event.target.value)}
            />
          )}
        </Field>
        <Field name="address" label="Adresse" errors={errors}>
          {(props) => (
            <AutoTextarea
              {...props}
              className={CONTROL}
              value={text('address')}
              maxLength={300}
              onValueChange={(value) => set('address', value)}
            />
          )}
        </Field>
        <Field
          name="hours"
          label="Horaires"
          errors={errors}
          hint="Une ligne par jour ou par plage, par exemple « Lun–Sam : 9 h – 18 h »."
        >
          {(props) => (
            <AutoTextarea
              {...props}
              className={CONTROL}
              value={text('hours')}
              maxLength={500}
              onValueChange={(value) => set('hours', value)}
            />
          )}
        </Field>
      </Section>

      <Section title="Textes de la boutique">
        <p className="text-sm text-stock-order">
          Du texte simple : une ligne vide sépare les paragraphes. Un champ vide
          n’est simplement pas affiché sur la boutique.
        </p>
        {(
          [
            ['deliveryTimes', 'Délais de livraison'],
            ['returnsPolicy', 'Retours et échanges'],
            ['about', 'À propos'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} name={key} label={label} errors={errors}>
            {(props) => (
              <AutoTextarea
                {...props}
                className={CONTROL}
                value={text(key)}
                maxLength={4000}
                onValueChange={(value) => set(key, value)}
              />
            )}
          </Field>
        ))}
      </Section>

      <Section title="Bannière de l’accueil">
        <p className="text-sm text-stock-order">
          Laissez un champ vide pour garder le texte d’origine. Le bouton mène
          toujours à une page de la boutique.
        </p>
        {(
          [
            ['heroTitle', 'Titre', 80],
            ['heroSlogan', 'Slogan sous le titre', 80],
            ['heroText', 'Description', 200],
            ['heroCtaLabel', 'Texte du bouton (30 caractères au maximum)', 30],
          ] as const
        ).map(([key, label, max]) => (
          <Field key={key} name={key} label={label} errors={errors}>
            {(props) => (
              <Input
                {...props}
                value={text(key)}
                maxLength={max}
                onChange={(event) => set(key, event.target.value)}
              />
            )}
          </Field>
        ))}
        <Field
          name="heroCtaHref"
          label="Lien du bouton"
          errors={errors}
          hint="Une adresse du site qui commence par « / » (exemple : /promos). Aucun lien externe."
        >
          {(props) => (
            <Input
              {...props}
              value={text('heroCtaHref')}
              maxLength={200}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => set('heroCtaHref', event.target.value)}
            />
          )}
        </Field>
        <Field name="heroCtaShortcut" label="Raccourci pour le lien" errors={errors}>
          {(props) => (
            <select
              {...props}
              className={CONTROL}
              value=""
              onChange={(event) => {
                if (event.target.value) set('heroCtaHref', event.target.value);
              }}
            >
              <option value="">Choisir une page…</option>
              <option value="/recherche">Tous les produits</option>
              <option value="/promos">Promotions</option>
              <option value="/categories">Catégories</option>
              {universes.map((universe) => (
                <option key={universe.id} value={`/univers/${universe.slug}`}>
                  Univers : {universe.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </Section>

      <Section title="Réseaux sociaux">
        <p className="text-sm text-stock-order">
          Adresses complètes en https. Un réseau sans adresse n’est pas
          affiché.
        </p>
        {(
          [
            ['socialFacebook', 'Facebook', 'https://www.facebook.com/…'],
            ['socialInstagram', 'Instagram', 'https://www.instagram.com/…'],
            ['socialTiktok', 'TikTok', 'https://www.tiktok.com/@…'],
          ] as const
        ).map(([key, label, placeholder]) => (
          <Field key={key} name={key} label={label} errors={errors}>
            {(props) => (
              <Input
                {...props}
                type="url"
                inputMode="url"
                value={text(key)}
                maxLength={200}
                placeholder={placeholder}
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => set(key, event.target.value)}
              />
            )}
          </Field>
        ))}
      </Section>

      <Section title="Pages légales">
        <p className="text-sm text-stock-order">
          Ces informations complètent les textes modèles des pages Conditions
          générales de vente, Mentions légales, Confidentialité et Cookies. La
          ligne qui contient un champ vide n’est pas affichée sur la boutique.
          Le numéro de téléphone et l’adresse sont ceux de « La boutique ».
          Faites relire ces textes par un juriste avant la mise en ligne.
        </p>
        {(
          [
            ['legalName', 'Raison sociale'],
            ['taxId', 'Matricule fiscal'],
            ['tradeRegister', 'Registre de commerce'],
            ['legalEmail', 'E-mail de contact (public)'],
            ['publisherName', 'Responsable de la publication'],
            ['hostName', 'Hébergeur du site'],
            ['hostAddress', 'Hébergeur, rue et ville'],
            ['hostPhone', 'Hébergeur, numéro d’appel'],
            ['returnDelay', 'Délai de retour (ex. « 7 jours »)'],
            ['jurisdiction', 'Tribunal compétent'],
            ['retentionOrders', 'Durée de conservation des commandes'],
            ['retentionAccounts', 'Durée de conservation des comptes'],
            ['retentionReviews', 'Durée de conservation des avis'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} name={key} label={label} errors={errors}>
            {(props) => (
              <Input
                {...props}
                value={text(key)}
                maxLength={300}
                onChange={(event) => set(key, event.target.value)}
              />
            )}
          </Field>
        ))}
      </Section>

      <Section title="Textes des pages légales">
        <p className="text-sm text-stock-order">
          Laissez vide pour garder le texte modèle. Pour le remplacer, écrivez
          votre texte : « ## » pour le titre de la page, « ### » pour un
          intitulé, « - » pour une liste, « **mot** » pour du gras. Un champ
          entre crochets comme [Téléphone] est remplacé par les informations
          ci-dessus.
        </p>
        {(
          [
            ['cgvText', 'Conditions générales de vente'],
            ['mentionsText', 'Mentions légales'],
            ['privacyText', 'Politique de confidentialité'],
            ['cookiesText', 'Cookies'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} name={key} label={label} errors={errors}>
            {(props) => (
              <AutoTextarea
                {...props}
                className={CONTROL}
                value={text(key)}
                maxLength={30000}
                onValueChange={(value) => set(key, value)}
              />
            )}
          </Field>
        ))}
      </Section>

      <Section title="Frais de livraison">
        <Field
          name="defaultFee"
          label="Frais par défaut (DT)"
          errors={errors}
          hint="Laissez vide si la livraison n’a pas de frais fixes."
        >
          {(props) => (
            <Input
              {...props}
              inputMode="decimal"
              value={fees.defaultFee}
              onChange={(event) =>
                setFees({ ...fees, defaultFee: event.target.value })
              }
            />
          )}
        </Field>
        <Field
          name="freeAbove"
          label="Livraison gratuite à partir de (DT)"
          errors={errors}
          hint="Vide : jamais gratuite."
        >
          {(props) => (
            <Input
              {...props}
              inputMode="decimal"
              value={fees.freeAbove}
              onChange={(event) =>
                setFees({ ...fees, freeAbove: event.target.value })
              }
            />
          )}
        </Field>
        <details className="rounded-ui border border-line">
          <summary className="min-h-11 cursor-pointer px-3 py-3 font-semibold">
            Prix par gouvernorat (facultatif)
          </summary>
          <div className="space-y-3 px-3 pb-3">
            <p className="text-sm text-stock-order">
              Un gouvernorat laissé vide utilise les frais par défaut.
            </p>
            {errors.feePerGovernorate && (
              <p role="alert" className="text-brand-orange-dark">
                {errors.feePerGovernorate}
              </p>
            )}
            <ul className="grid gap-3 sm:grid-cols-2">
              {GOVERNORATES.map((name) => (
                <li key={name} className="space-y-1">
                  <label
                    htmlFor={`gouv-${name}`}
                    className="block text-sm font-semibold"
                  >
                    {name}
                  </label>
                  <Input
                    id={`gouv-${name}`}
                    inputMode="decimal"
                    placeholder="par défaut"
                    value={perGovernorate[name] ?? ''}
                    onChange={(event) => {
                      setDone(false);
                      setPerGovernorate({
                        ...perGovernorate,
                        [name]: event.target.value,
                      });
                    }}
                  />
                </li>
              ))}
            </ul>
          </div>
        </details>
      </Section>

      <Section title="E-mails envoyés aux clients">
        <p className="text-sm text-stock-order">
          Seulement quand le client a donné son adresse e-mail à la commande.
        </p>
        <Toggle
          label="Commande reçue"
          checked={form.emailOrderReceived}
          onChange={(value) => set('emailOrderReceived', value)}
        />
        <Toggle
          label="Commande expédiée"
          checked={form.emailOrderShipped}
          onChange={(value) => set('emailOrderShipped', value)}
        />
        <Toggle
          label="Commande annulée"
          checked={form.emailOrderCancelled}
          onChange={(value) => set('emailOrderCancelled', value)}
        />
      </Section>

      <Section title="Alertes pour l’équipe">
        <Field
          name="adminAlertEmail"
          label="E-mail pour les alertes"
          errors={errors}
          hint="Reçoit les alertes de stock bas et de rupture, et les nouvelles commandes. Vide : aucune alerte par e-mail."
        >
          {(props) => (
            <Input
              {...props}
              type="email"
              inputMode="email"
              autoComplete="off"
              value={text('adminAlertEmail')}
              onChange={(event) => set('adminAlertEmail', event.target.value)}
            />
          )}
        </Field>
        <Field
          name="maxOrderAmount"
          label="Montant maximum par commande"
          errors={errors}
          hint="Au-delà, la commande est refusée (anti-abus). Vide : aucune limite."
        >
          {(props) => (
            <Input
              {...props}
              inputMode="decimal"
              value={fees.maxOrderAmount}
              onChange={(event) =>
                setFees({ ...fees, maxOrderAmount: event.target.value })
              }
            />
          )}
        </Field>
      </Section>

      {error && <Alert>{error}</Alert>}
      {done && <Alert tone="success">Réglages enregistrés.</Alert>}
      <Button
        type="submit"
        size="lg"
        loading={pending}
        className="w-full sm:w-auto"
      >
        Enregistrer
      </Button>
    </form>
  );
}
