import { useEffect, useRef } from "react";
import { toast } from "react-toastify";

/**
 * Shows the message an action returned (`{ ok, message }`) as a toast, once
 * per submission. Pass a fetcher, or the value of useActionData().
 */
export const useActionToast = (fetcherOrData, { quietSuccess = false } = {}) => {
  const result = fetcherOrData && "state" in fetcherOrData ? fetcherOrData.data : fetcherOrData;
  const idle = fetcherOrData && "state" in fetcherOrData ? fetcherOrData.state === "idle" : true;
  const last = useRef(null);
  useEffect(() => {
    if (!idle || !result || result === last.current) return;
    last.current = result;
    if (!result.message) return;
    if (result.ok === false) toast.error(result.message);
    else if (!quietSuccess) toast.success(result.message);
  }, [idle, result, quietSuccess]);
  return result;
};
