import { useMemo, useState } from "react";
import { City, Country, State } from "country-state-city";
import { Field } from "./Field";

const COUNTRIES = Country.getAllCountries();
const byName = (list, name) => list.find((x) => x.name.toLowerCase() === String(name ?? "").toLowerCase());

/**
 * Address inputs in the API's shape (api-guide §4): address, city, state,
 * country, pinCode (6 digits) and, unless `withPhone` is false, mobileNumber
 * (10 digits). Country, state and city lists come from country-state-city.
 * `prefix` namespaces the names (e.g. "address." for a nested body).
 */
export const AddressFields = ({ value = {}, prefix = "", withPhone = true }) => {
  const [country, setCountry] = useState(value.country || "India");
  const [state, setState] = useState(value.state ?? "");
  const countryCode = byName(COUNTRIES, country)?.isoCode;
  const states = useMemo(() => (countryCode ? State.getStatesOfCountry(countryCode) : []), [countryCode]);
  const stateCode = byName(states, state)?.isoCode;
  const cities = useMemo(
    () => (countryCode && stateCode ? City.getCitiesOfState(countryCode, stateCode) : []),
    [countryCode, stateCode]
  );
  const n = (k) => `${prefix}${k}`;
  const keepCity = value.city && value.state === state && !cities.some((c) => c.name === value.city);

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <Field label="Street address" name={n("address")} required maxLength={255} defaultValue={value.address} autoComplete="street-address" className="sm:col-span-2" />
      <Field label="Country" as="select" name={n("country")} required value={country} onChange={(e) => { setCountry(e.target.value); setState(""); }}>
        {COUNTRIES.map((c) => <option key={c.isoCode} value={c.name}>{c.name}</option>)}
      </Field>
      <Field label="State" as="select" name={n("state")} required value={state} onChange={(e) => setState(e.target.value)}>
        <option value="">Select a state</option>
        {states.map((s) => <option key={s.isoCode} value={s.name}>{s.name}</option>)}
      </Field>
      <Field label="City" as="select" name={n("city")} required defaultValue={value.state === state ? value.city ?? "" : ""} key={`${country}-${state}`}>
        <option value="">{state ? "Select a city" : "Select a state first"}</option>
        {keepCity && <option value={value.city}>{value.city}</option>}
        {cities.map((c, i) => <option key={`${c.name}-${i}`} value={c.name}>{c.name}</option>)}
      </Field>
      <Field label="PIN code" name={n("pinCode")} required inputMode="numeric" pattern="\d{6}" maxLength={6} defaultValue={value.pinCode} autoComplete="postal-code" hint="6 digits" />
      {withPhone && (
        <Field label="Mobile number" name={n("mobileNumber")} required inputMode="numeric" pattern="\d{10}" maxLength={10} defaultValue={value.mobileNumber} autoComplete="tel-national" hint="10 digits" />
      )}
    </div>
  );
};
