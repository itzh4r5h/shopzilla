import { useState } from "react";
import PLACES from "../lib/india-places.json";
import { Field } from "./Field";
import { Select } from "./Select";

// ShopZilla ships within India: its 36 states and union territories, each with its cities.
const STATES = Object.keys(PLACES);
const stateNamed = (name) => STATES.find((s) => s.toLowerCase() === String(name ?? "").toLowerCase()) ?? "";

/**
 * Address inputs in the API's shape (api-guide §4): address, city, state,
 * country, pinCode (6 digits) and, unless `withPhone` is false, mobileNumber
 * (10 digits). India only: the country is fixed, states and cities come from
 * lib/india-places.json. `prefix` namespaces the names (e.g. "address." for a nested body).
 */
export const AddressFields = ({ value = {}, prefix = "", withPhone = true }) => {
  const [state, setState] = useState(stateNamed(value.state));
  const cities = PLACES[state] ?? [];
  const n = (k) => `${prefix}${k}`;
  const savedState = stateNamed(value.state);
  const keepCity = value.city && savedState === state && !cities.includes(value.city);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Street address" name={n("address")} required maxLength={255} defaultValue={value.address} autoComplete="street-address" className="sm:col-span-2" />
      <Field label="Country" name={n("country")} value="India" readOnly />
      <Select field label="State" name={n("state")} required value={state} placeholder="Select a state" options={STATES} onChange={setState} />
      <Select
        key={state}
        field
        label="City"
        name={n("city")}
        required
        disabled={!state}
        defaultValue={savedState === state ? value.city ?? "" : ""}
        placeholder={state ? "Select a city" : "Select a state first"}
        options={[...new Set([...(keepCity ? [value.city] : []), ...cities])]}
      />
      <Field label="PIN code" name={n("pinCode")} required inputMode="numeric" pattern="\d{6}" maxLength={6} defaultValue={value.pinCode} autoComplete="postal-code" hint="6 digits" />
      {withPhone && (
        <Field label="Mobile number" name={n("mobileNumber")} required inputMode="numeric" pattern="\d{10}" maxLength={10} defaultValue={value.mobileNumber} autoComplete="tel-national" hint="10 digits" />
      )}
    </div>
  );
};
