import { redirect } from "next/navigation";

export default function Home() {
  //redirect("/timetable");
  return (
    <main className="flex flex-1 flex-col items-center justify-between p-24">
      <div className="z-10 w-full max-w-5xl items-center justify-between font-mono text-sm lg:flex">
        <p className="flex w-full justify-center border-b border-gray-300 bg-gradient-to-b from-zinc-200 pb-6 pt-8 backdrop-blur-2xl dark:border-neutral-800 dark:bg-zinc-800/30 dark:from-inherit lg:w-auto lg:rounded-xl lg:border lg:bg-gray-200 lg:p-4 lg:dark:bg-zinc-800/30">
          Welcome to SSSVT Tools!<br />
          This app is actively being worked on, lots of features are missing or broken.
        </p>
      </div>
    </main>
  )
}
