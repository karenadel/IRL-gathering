import AuthLayout from "./AuthLayout";

// Keep the route boundary lazy while auth pages share AuthScene's context.
export default function AuthRouteLayout() {
  return <AuthLayout />;
}
