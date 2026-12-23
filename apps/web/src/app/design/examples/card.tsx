import { Button } from "@visora/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@visora/ui/components/card";

export default function CardExample() {
  return (
    <Card className="max-w-80">
      <CardHeader>
        <CardTitle>Iced coffee promo</CardTitle>
        <CardDescription>20% off, 12 to 14 December</CardDescription>
      </CardHeader>
      <CardContent>Two feed posts and one story.</CardContent>
      <CardFooter>
        <Button variant="outline">Open</Button>
      </CardFooter>
    </Card>
  );
}
