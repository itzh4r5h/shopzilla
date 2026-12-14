import { useMemo, useState } from "react";
import { City, Country, State } from "country-state-city";
import { Field } from "./Field";
import { Select } from "./Select";

const COUNTRIES = Country.getAllCountries();
const COUNTRY_NAMES = COUNTRIES.map((c) => c.name);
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
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Street address" name={n("address")} required maxLength={255} defaultValue={value.address} autoComplete="street-address" className="sm:col-span-2" />
      <Select
        field
        label="Country"
        name={n("country")}
        required
        value={country}
        options={COUNTRY_NAMES}
        onChange={(v) => {
          setCountry(v);
          setState("");
        }}
      />
      <Select field label="State" name={n("state")} required value={state} placeholder="Select a state" options={states.map((s) => s.name)} onChange={setState} />
      <Select
        key={`${country}-${state}`}
        field
        label="City"
        name={n("city")}
        required
        disabled={!state}
        defaultValue={value.state === state ? value.city ?? "" : ""}
        placeholder={state ? "Select a city" : "Select a state first"}
        options={[...new Set([...(keepCity ? [value.city] : []), ...cities.map((c) => c.name)])]}
      />
      <Field label="PIN code" name={n("pinCode")} required inputMode="numeric" pattern="\d{6}" maxLength={6} defaultValue={value.pinCode} autoComplete="postal-code" hint="6 digits" />
      {withPhone && (
        <Field label="Mobile number" name={n("mobileNumber")} required inputMode="numeric" pattern="\d{10}" maxLength={10} defaultValue={value.mobileNumber} autoComplete="tel-national" hint="10 digits" />
      )}
    </div>
  );
};
