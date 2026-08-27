import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { teamMembers, socialLinks } from "@/lib/showcase-data";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { Section } from "./section";
import Link from "next/link";

export function TeamSection() {
  return (
    <Section id="team">
      <div className="flex flex-col items-center text-center">
        <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline">
          Meet the Innovators
        </h2>
        <p className="mt-4 max-w-3xl text-muted-foreground md:text-xl/relaxed">
          We are a passionate team of developers, designers, and AI enthusiasts
          dedicated to making the world a safer place through technology.
        </p>
      </div>
      <div className="mx-auto mt-12 grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {teamMembers.map((member) => {
          const image = PlaceHolderImages.find((img) => img.id === member.avatarId);
          return (
            <Card key={member.name} className="text-center">
              <CardHeader>
                <Avatar className="mx-auto h-24 w-24 border-2 border-primary">
                  {image && (
                    <AvatarImage
                      src={image.imageUrl}
                      alt={member.name}
                      data-ai-hint={image.imageHint}
                    />
                  )}
                  <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                </Avatar>
              </CardHeader>
              <CardContent>
                <CardTitle className="font-headline text-lg">{member.name}</CardTitle>
                <CardDescription>{member.role}</CardDescription>
              </CardContent>
              <CardFooter className="justify-center gap-4">
                {socialLinks.map((social) => (
                  <Link href={social.href} key={social.name} aria-label={social.name}>
                    <social.icon className="h-5 w-5 text-muted-foreground hover:text-primary" />
                  </Link>
                ))}
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </Section>
  );
}
