/** One entry of the `errors` list of a 422 response from `POST /api/orders`. */
export interface OrderValidationError {
  field: string;
  message: string;
}
